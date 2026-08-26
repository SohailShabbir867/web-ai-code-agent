import {
  TypedEventEmitter,
  AgentTask,
  TaskStatus,
  assertValidTaskStateTransition,
  ActionPayload,
  VerificationResult,
} from '@web-ai-code-agent/shared';
import { ActionEngine } from '@web-ai-code-agent/action-engine';
import { ContextEngine } from '@web-ai-code-agent/context-engine';
import { LocalStorageDatabase } from '@web-ai-code-agent/storage';
import { defaultAppConfig } from '@web-ai-code-agent/config';
import { WebAIProvider } from '@web-ai-code-agent/provider-sdk';
import { extractJSONCandidate, safeParseModelJSON } from '@web-ai-code-agent/protocol';
import { SafetyEngine } from '../safety/safety-engine.js';
import { ModelRouter } from './model-router.js';

export interface ModelParsedPlan {
  thought?: string;
  reflection?: string;
  summary?: string;
  actions: ActionPayload[];
  verification?: {
    commands?: string[];
  };
}

export class AgentOrchestrator extends TypedEventEmitter {
  private actionEngine: ActionEngine;
  private contextEngine: ContextEngine;
  private storage: LocalStorageDatabase;
  private safetyEngine: SafetyEngine;
  private router: ModelRouter;

  constructor(
    private workspaceRoot: string,
    providersMap: Map<string, WebAIProvider>,
  ) {
    super();
    this.actionEngine = new ActionEngine(workspaceRoot);
    this.contextEngine = new ContextEngine(workspaceRoot);
    this.storage = new LocalStorageDatabase(workspaceRoot);
    this.safetyEngine = new SafetyEngine(defaultAppConfig.security);
    this.router = new ModelRouter(providersMap);
  }

  async runTask(task: AgentTask): Promise<void> {
    await this.storage.init();
    task.iteration = task.iteration || 1;
    task.maxIterations = task.maxIterations || 3;
    task.executedActions = task.executedActions || [];
    task.proposedActions = task.proposedActions || [];

    const startTime = Date.now();

    while (task.iteration <= task.maxIterations) {
      try {
        await this.setTaskStatus(task, 'ANALYZING');

        // 1. Collect sanitized, budgeted context and symbol map
        await this.setTaskStatus(task, 'COLLECTING_CONTEXT');
        const context = await this.contextEngine.collectContext({
          prompt: task.prompt,
          maxTokens: 8000,
          includeRepoMap: task.iteration === 1,
        });

        // 2. Select AI Provider
        await this.setTaskStatus(task, 'SELECTING_PROVIDER');
        const provider = this.router.selectProvider(task.taskType, task.providerId);
        task.providerId = provider.id;

        // 3. Construct Reflexion Self-Healing Prompt
        await this.setTaskStatus(task, 'SENDING');
        const formattedUserPrompt = this.formatReflexionPrompt(task);

        await provider.sendPrompt({
          taskId: task.id,
          userPrompt: formattedUserPrompt,
          contextSnippets: context.map((c) => ({ filePath: c.filePath, content: c.content })),
        });

        // 4. Wait for response & extract
        await this.setTaskStatus(task, 'WAITING_RESPONSE');
        await provider.waitForCompletion();
        const response = await provider.extractResponse();

        // 5. Parse structured actions with automated JSON repair
        await this.setTaskStatus(task, 'PARSING');
        const parsed = safeParseModelJSON<ModelParsedPlan>(response.rawText, {
          summary: response.rawText,
          actions: [],
        });

        await this.emit('task.response', {
          taskId: task.id,
          rawText: response.rawText,
          summary: parsed.summary || response.rawText,
        });

        task.proposedActions = parsed.actions || [];

        // 6. Validate & Await approval
        await this.setTaskStatus(task, 'VALIDATING');
        await this.setTaskStatus(task, 'AWAITING_APPROVAL');

        // 7. Execute safe approved actions
        await this.setTaskStatus(task, 'EXECUTING');
        for (const action of task.proposedActions) {
          const validation = this.safetyEngine.validateAction(action);
          if (validation.allowed) {
            await this.emit('action.started', { taskId: task.id, action });
            const result = await this.actionEngine.execute(action);
            task.executedActions.push(result);
            await this.emit('action.completed', { taskId: task.id, result });

            // Audit log
            await this.storage.logAudit({
              id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              taskId: task.id,
              timestamp: Date.now(),
              event: `action.executed:${action.type}`,
              risk: action.risk,
              details: { actionId: action.id, success: result.success },
            });

            if (!result.success) {
              throw new Error(`Action "${action.type}" failed on "${action.path || action.command}": ${result.error}`);
            }
          }
        }

        // 8. Verify
        await this.setTaskStatus(task, 'VERIFYING');
        const verification = await this.verifyChanges(parsed.verification?.commands);

        if (verification.passed) {
          await this.setTaskStatus(task, 'COMPLETED');
          task.metrics = {
            startTime,
            endTime: Date.now(),
            durationMs: Date.now() - startTime,
            iterationsCount: task.iteration,
          };
          await this.storage.saveTask(task);
          await this.emit('task.completed', { taskId: task.id, durationMs: task.metrics.durationMs });
          return;
        }

        // Verification failed — handle retry loop with Reflexion
        if (task.iteration < task.maxIterations) {
          task.iteration++;
          task.error = `Verification failed: ${verification.summary}\nTest Output:\n${verification.testOutput || 'No output'}`;
          await this.setTaskStatus(task, 'RETRYING');
          await this.emit('task.retrying', {
            taskId: task.id,
            iteration: task.iteration,
            maxIterations: task.maxIterations,
            previousError: task.error,
          });
          continue;
        } else {
          throw new Error(`Task exceeded max iterations (${task.maxIterations}) with failing verification.`);
        }
      } catch (err: any) {
        if (task.iteration < task.maxIterations && task.status !== 'RETRYING') {
          task.iteration++;
          task.error = err.message;
          await this.setTaskStatus(task, 'RETRYING');
          await this.emit('task.retrying', {
            taskId: task.id,
            iteration: task.iteration,
            maxIterations: task.maxIterations,
            previousError: err.message,
          });
          continue;
        } else {
          if (task.status !== 'FAILED') {
            await this.setTaskStatus(task, 'FAILED');
          }
          task.error = err.message;
          await this.storage.saveTask(task);
          await this.emit('task.failed', { taskId: task.id, error: err.message, fatal: true });
          return;
        }
      }
    }
  }

  private formatReflexionPrompt(task: AgentTask): string {
    if (task.iteration === 1) {
      return task.prompt;
    }

    const previousErrorText = typeof task.error === 'object' ? task.error?.message : task.error;
    return `
${task.prompt}

============================================================
[REFLEXION VERBAL REINFORCEMENT - ATTEMPT #${task.iteration}]
The previous patch did not pass verification.
Error Diagnosis:
${previousErrorText}

Instructions for Self-Correction:
1. Reflect on why the previous action failed.
2. Formulate a corrected hypothesis.
3. Output the exact updated JSON actions (using <<<<<<< SEARCH / ======= / >>>>>>> blocks or file.write).
============================================================`.trim();
  }

  private async verifyChanges(commands?: string[]): Promise<VerificationResult> {
    if (!commands || commands.length === 0) {
      return { passed: true, summary: 'No verification test commands specified' };
    }

    for (const cmd of commands) {
      // Validate each verification command through the safety engine
      // to prevent AI-injected commands from bypassing security policy.
      const riskLevel = this.actionEngine.terminalTools.classifyRisk(cmd);
      const verifyAction: ActionPayload = {
        id: `verify_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        type: 'terminal.run',
        command: cmd,
        risk: riskLevel,
        description: `Verification command: ${cmd}`,
      };
      const validation = this.safetyEngine.validateAction(verifyAction);
      if (!validation.allowed) {
        return {
          passed: false,
          summary: `Verification command "${cmd}" blocked by security policy: ${validation.reason}`,
        };
      }

      const res = await this.actionEngine.terminalTools.runCommand(cmd, 30000);
      if (res.exitCode !== 0) {
        return {
          passed: false,
          summary: `Command "${cmd}" exited with code ${res.exitCode}`,
          testOutput: res.stderr || res.stdout,
        };
      }
    }
    return { passed: true, summary: 'All verification commands passed' };
  }

  private async setTaskStatus(task: AgentTask, status: TaskStatus): Promise<void> {
    const from = task.status;
    assertValidTaskStateTransition(task.id, from, status);
    task.status = status;
    task.updatedAt = Date.now();
    await this.emit('task.statusChanged', { taskId: task.id, from, to: status, timestamp: task.updatedAt });
  }
}
