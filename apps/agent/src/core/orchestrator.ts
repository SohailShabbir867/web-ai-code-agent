import { TypedEventEmitter, AgentTask, TaskStatus, assertValidTaskStateTransition } from '@web-ai-code-agent/shared';
import { ActionEngine } from '@web-ai-code-agent/action-engine';
import { ContextEngine } from '@web-ai-code-agent/context-engine';
import { LocalStorageDatabase } from '@web-ai-code-agent/storage';
import { defaultAppConfig } from '@web-ai-code-agent/config';
import { WebAIProvider } from '@web-ai-code-agent/provider-sdk';
import { extractJSONCandidate } from '@web-ai-code-agent/protocol';
import { SafetyEngine } from '../safety/safety-engine.js';
import { ModelRouter } from './model-router.js';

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
    await this.setTaskStatus(task, 'ANALYZING');

    // 1. Collect context
    await this.setTaskStatus(task, 'COLLECTING_CONTEXT');
    const context = await this.contextEngine.collectContext({ prompt: task.prompt });

    // 2. Select provider
    await this.setTaskStatus(task, 'SELECTING_PROVIDER');
    const provider = this.router.selectProvider(task.taskType, task.providerId);
    task.providerId = provider.id;

    // 3. Send to provider
    await this.setTaskStatus(task, 'SENDING');
    await provider.sendPrompt({
      taskId: task.id,
      userPrompt: task.prompt,
      contextSnippets: context.map((c) => ({ filePath: c.filePath, content: c.content })),
    });

    // 4. Wait & Extract
    await this.setTaskStatus(task, 'WAITING_RESPONSE');
    await provider.waitForCompletion();
    const response = await provider.extractResponse();

    // 5. Parse & Validate
    await this.setTaskStatus(task, 'PARSING');
    let parsed: any;
    try {
      const jsonCandidate = extractJSONCandidate(response.rawText);
      parsed = JSON.parse(jsonCandidate);
    } catch {
      parsed = { summary: response.rawText, actions: [] };
    }

    // 6. Plan actions
    task.proposedActions = parsed.actions || [];
    await this.setTaskStatus(task, 'AWAITING_APPROVAL');

    // 7. Execute safe actions
    await this.setTaskStatus(task, 'EXECUTING');
    for (const action of task.proposedActions) {
      const validation = this.safetyEngine.validateAction(action);
      if (validation.allowed) {
        const result = await this.actionEngine.execute(action);
        task.executedActions.push(result);
      }
    }

    // 8. Complete
    await this.setTaskStatus(task, 'COMPLETED');
    await this.storage.saveTask(task);
  }

  private async setTaskStatus(task: AgentTask, status: TaskStatus): Promise<void> {
    const from = task.status;
    assertValidTaskStateTransition(task.id, from, status);
    task.status = status;
    task.updatedAt = Date.now();
    await this.emit('task.statusChanged', { taskId: task.id, from, to: status, timestamp: task.updatedAt });
  }
}
