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

/** Wraps a promise with a hard timeout */
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`[Timeout] ${label} exceeded ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timer!);
    return result;
  } catch (err) {
    clearTimeout(timer!);
    throw err;
  }
}

export class AgentOrchestrator extends TypedEventEmitter {
  private actionEngine: ActionEngine;
  private contextEngine: ContextEngine;
  private storage: LocalStorageDatabase;
  private safetyEngine: SafetyEngine;
  private router: ModelRouter;
  private storageInitPromise: Promise<void> | null = null;

  // Auto-approve mode: when true, skip manual approval for non-critical actions
  autoApprove = true;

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

  /** Lazy-init storage — called once across all tasks */
  private ensureStorageInit(): Promise<void> {
    if (!this.storageInitPromise) {
      this.storageInitPromise = this.storage.init().catch((err) => {
        // Reset so next task can retry
        this.storageInitPromise = null;
        throw err;
      });
    }
    return this.storageInitPromise;
  }

  async runTask(task: AgentTask): Promise<void> {
    await this.ensureStorageInit();

    task.iteration = task.iteration || 1;
    task.maxIterations = task.maxIterations || 3;
    task.executedActions = task.executedActions || [];
    task.proposedActions = task.proposedActions || [];

    const startTime = Date.now();

    // Announce task creation
    await this.emit('task.created', { task });

    while (task.iteration <= task.maxIterations) {
      try {
        await this.setTaskStatus(task, 'ANALYZING');

        // 1. Collect sanitized, budgeted context and symbol map
        await this.setTaskStatus(task, 'COLLECTING_CONTEXT');
        const context = await withTimeout(
          this.contextEngine.collectContext({
            prompt: task.prompt,
            maxTokens: 8000,
            includeRepoMap: task.iteration === 1,
          }),
          30000,
          'collectContext',
        );

        // 2. Select AI Provider (health-gated)
        await this.setTaskStatus(task, 'SELECTING_PROVIDER');
        const provider = await this.router.selectHealthyProvider(task.taskType, task.providerId);
        task.providerId = provider.id;
        await this.emit('provider.selected', { taskId: task.id, providerId: provider.id, reason: 'ModelRouter selection' });

        // 3. Construct Reflexion Self-Healing Prompt
        await this.setTaskStatus(task, 'SENDING');
        const formattedUserPrompt = this.formatReflexionPrompt(task);

        await withTimeout(
          provider.sendPrompt({
            taskId: task.id,
            userPrompt: formattedUserPrompt,
            systemPrompt: this.buildSystemPrompt(),
            contextSnippets: context.map((c) => ({ filePath: c.filePath, content: c.content })),
          }),
          60000,
          'sendPrompt',
        );

        await this.emit('prompt.sent', { taskId: task.id, providerId: provider.id });

        // 4. Wait for response & extract
        await this.setTaskStatus(task, 'WAITING_RESPONSE');
        await withTimeout(provider.waitForCompletion(120000), 125000, 'waitForCompletion');

        await this.setTaskStatus(task, 'PARSING');
        const response = await withTimeout(provider.extractResponse(), 15000, 'extractResponse');

        await this.emit('response.completed', {
          taskId: task.id,
          durationMs: response.durationMs,
          rawLength: response.rawText.length,
        });

        // 5. Parse structured actions with automated JSON repair
        const parsed = safeParseModelJSON<ModelParsedPlan>(response.rawText, {
          summary: response.rawText,
          actions: [],
        });

        await this.emit('task.response', {
          taskId: task.id,
          providerId: provider.id,
          rawText: response.rawText,
          summary: parsed.summary || response.rawText,
        });

        await this.emit('response.parsed', {
          taskId: task.id,
          actionsCount: (parsed.actions || []).length,
        });

        task.proposedActions = parsed.actions || [];

        // 6. Validate & filter actions through safety engine
        await this.setTaskStatus(task, 'VALIDATING');

        if (task.proposedActions.length > 0) {
          await this.emit('action.proposed', { taskId: task.id, actions: task.proposedActions });
        }

        const approvedActions: ActionPayload[] = [];
        const blockedActions: ActionPayload[] = [];

        for (const action of task.proposedActions) {
          const validation = this.safetyEngine.validateAction(action);
          if (!validation.allowed) {
            blockedActions.push(action);
            await this.emit('action.failed', {
              taskId: task.id,
              actionId: action.id,
              error: `Blocked by safety engine: ${validation.reason}`,
            });
          } else if (validation.requiresApproval && !this.autoApprove) {
            // In non-auto-approve mode, skip actions requiring manual approval
            blockedActions.push(action);
          } else {
            approvedActions.push(action);
          }
        }

        // 7. Execute approved actions
        await this.setTaskStatus(task, 'EXECUTING');
        for (const action of approvedActions) {
          await this.emit('action.started', { taskId: task.id, action });
          const result = await this.actionEngine.execute(action);
          task.executedActions.push(result);
          await this.emit('action.completed', { taskId: task.id, result });

          // Audit log every executed action
          await this.storage.logAudit({
            id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            taskId: task.id,
            timestamp: Date.now(),
            event: `action.executed:${action.type}`,
            risk: action.risk,
            details: { actionId: action.id, success: result.success, path: action.path },
          });

          if (!result.success) {
            throw new Error(
              `Action "${action.type}" failed on "${action.path || action.command}": ${result.error}`,
            );
          }
        }

        // 8. Verify
        await this.setTaskStatus(task, 'VERIFYING');
        await this.emit('verification.started', { taskId: task.id });
        const verification = await this.verifyChanges(parsed.verification?.commands);

        if (verification.passed) {
          await this.emit('verification.passed', { taskId: task.id, result: verification });
          await this.setTaskStatus(task, 'COMPLETED');
          task.metrics = {
            startTime,
            endTime: Date.now(),
            durationMs: Date.now() - startTime,
            tokenUsageEstimate: response.tokenEstimate,
            iterationsCount: task.iteration,
          };
          await this.storage.saveTask(task);
          await this.emit('task.completed', { taskId: task.id, durationMs: task.metrics.durationMs });
          return;
        }

        await this.emit('verification.failed', { taskId: task.id, result: verification });

        // Verification failed — retry with Reflexion
        if (task.iteration < task.maxIterations) {
          task.iteration++;
          task.error = `Verification failed: ${verification.summary}\nTest Output:\n${verification.testOutput || 'No output'}`;
          await this.setTaskStatus(task, 'RETRYING');
          await this.emit('task.retrying', {
            taskId: task.id,
            iteration: task.iteration,
            maxIterations: task.maxIterations,
            previousError: String(task.error),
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
          await this.storage.saveTask(task).catch(() => {}); // best-effort save on failure
          await this.emit('task.failed', { taskId: task.id, error: err.message, fatal: true });
          return;
        }
      }
    }
  }

  /** Build system prompt instructing the AI to output structured JSON */
  private buildSystemPrompt(): string {
    return `You are an expert AI coding assistant embedded in a local developer CLI.

When you respond to coding tasks, output a structured JSON response in this format:
{
  "thought": "your analysis of the problem",
  "summary": "a brief human-readable explanation of what you'll do (shown to the user)",
  "actions": [
    {
      "id": "act_1",
      "type": "file.write",
      "path": "src/example.ts",
      "content": "// file content here",
      "risk": "low",
      "description": "what this action does"
    }
  ],
  "verification": {
    "commands": ["npx tsc --noEmit", "npm test"]
  }
}

Action types: file.read, file.write, file.create, file.delete, file.patch, terminal.run, git.status, git.diff, git.checkpoint
Risk levels: low, medium, high, critical

If the task is conversational (explain/answer questions), output a JSON with empty actions array and put your full answer in "summary".
Always produce valid JSON. Do not use markdown code fences around the JSON.`;
  }

  private formatReflexionPrompt(task: AgentTask): string {
    if (task.iteration === 1) {
      return task.prompt;
    }

    const previousErrorText = typeof task.error === 'object'
      ? (task.error as any)?.message
      : task.error;

    return `${task.prompt}

============================================================
[REFLEXION SELF-CORRECTION — ATTEMPT #${task.iteration} of ${task.maxIterations}]

The previous attempt did NOT pass verification.
Error Diagnosis:
${previousErrorText}

Self-Correction Instructions:
1. Carefully analyze why the previous action failed.
2. Formulate a corrected, complete hypothesis.
3. Output corrected JSON actions (file.write with complete file content, or file.patch with <<<<<<< SEARCH blocks).
4. Set verification.commands to verify your fix (e.g. "npm test", "npx tsc --noEmit").
============================================================`.trim();
  }

  private async verifyChanges(commands?: string[]): Promise<VerificationResult> {
    if (!commands || commands.length === 0) {
      return { passed: true, summary: 'No verification test commands specified' };
    }

    for (const cmd of commands) {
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
          testOutput: (res.stderr || res.stdout).substring(0, 2000),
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