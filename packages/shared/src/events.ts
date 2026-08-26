import type { AgentTask, ActionPayload, ActionResult, VerificationResult, TaskStatus } from './models.js';

export type AgentEventMap = {
  'task.created': { task: AgentTask };
  'task.statusChanged': { taskId: string; from: TaskStatus; to: TaskStatus };
  'context.requested': { taskId: string; target: string };
  'context.collected': { taskId: string; itemCount: number };
  'provider.selected': { taskId: string; providerId: string };
  'browser.started': { sessionId: string };
  'browser.ready': { sessionId: string };
  'prompt.sent': { taskId: string; providerId: string };
  'response.started': { taskId: string };
  'response.completed': { taskId: string; durationMs: number };
  'response.parsed': { taskId: string; actionsCount: number };
  'action.proposed': { taskId: string; actions: ActionPayload[] };
  'approval.requested': { taskId: string; actions: ActionPayload[] };
  'approval.granted': { taskId: string; actionIds: string[] };
  'approval.denied': { taskId: string; reason: string };
  'action.started': { taskId: string; action: ActionPayload };
  'action.completed': { taskId: string; result: ActionResult };
  'verification.started': { taskId: string; command?: string };
  'verification.passed': { taskId: string; result: VerificationResult };
  'verification.failed': { taskId: string; result: VerificationResult };
  'task.completed': { taskId: string };
  'task.failed': { taskId: string; error: string };
  'task.cancelled': { taskId: string };
};

export type EventListener<T> = (data: T) => void | Promise<void>;

export class TypedEventEmitter {
  private listeners: Map<keyof AgentEventMap, Set<EventListener<any>>> = new Map();

  on<K extends keyof AgentEventMap>(event: K, listener: EventListener<AgentEventMap[K]>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
    return () => this.off(event, listener);
  }

  off<K extends keyof AgentEventMap>(event: K, listener: EventListener<AgentEventMap[K]>): void {
    this.listeners.get(event)?.delete(listener);
  }

  async emit<K extends keyof AgentEventMap>(event: K, data: AgentEventMap[K]): Promise<void> {
    const listeners = this.listeners.get(event);
    if (!listeners) return;
    for (const listener of Array.from(listeners)) {
      try {
        await listener(data);
      } catch (err) {
        console.error(`[EventBus] Error in listener for event "${String(event)}":`, err);
      }
    }
  }
}
