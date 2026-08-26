import type { AgentTask, ActionPayload, ActionResult, VerificationResult, TaskStatus, ActionRiskLevel } from './models.js';

/**
 * Complete strongly-typed event map representing all domain events in the system,
 * including 16-state lifecycle transitions, IPC actions, streaming tokens, approvals, and audits.
 */
export type AgentEventMap = {
  // Task Lifecycle Events
  'task.created': { task: AgentTask };
  'task.statusChanged': { taskId: string; from: TaskStatus; to: TaskStatus; timestamp?: number };
  'task.retrying': { taskId: string; iteration: number; maxIterations: number; previousError?: string };
  'task.completed': { taskId: string; durationMs?: number };
  'task.failed': { taskId: string; error: string; fatal?: boolean };
  'task.cancelled': { taskId: string; reason?: string };
  'task.response': { taskId: string; providerId?: string; rawText: string; summary?: string };

  // Context Engine Events
  'context.requested': { taskId: string; target: string; depth?: number };
  'context.collected': { taskId: string; itemCount: number; totalTokensEstimate?: number };

  // Model & Provider Events
  'provider.selected': { taskId: string; providerId: string; reason?: string };
  'prompt.sent': { taskId: string; providerId: string; tokenCount?: number };
  'stream.delta': { taskId: string; providerId: string; chunk: string; accumulatedLength: number };
  'stream.finish': { taskId: string; providerId: string; totalText: string; durationMs: number };
  'response.started': { taskId: string; providerId?: string };
  'response.completed': { taskId: string; durationMs: number; rawLength?: number };
  'response.parsed': { taskId: string; actionsCount: number; rawActions?: unknown[] };

  // Browser Worker Events
  'browser.started': { sessionId: string; headless?: boolean };
  'browser.ready': { sessionId: string; targetUrl?: string };
  'browser.error': { sessionId: string; error: string };

  // Action & Approval Events
  'action.proposed': { taskId: string; actions: ActionPayload[] };
  'approval.requested': { taskId: string; actions: ActionPayload[]; highestRisk?: ActionRiskLevel };
  'approval.granted': { taskId: string; actionIds: string[] };
  'approval.denied': { taskId: string; reason: string };
  'action.started': { taskId: string; action: ActionPayload };
  'action.completed': { taskId: string; result: ActionResult };
  'action.failed': { taskId: string; actionId: string; error: string };

  // Diff & Verification Events
  'diff.created': { taskId: string; filePath: string; diffContent: string };
  'verification.started': { taskId: string; command?: string };
  'verification.passed': { taskId: string; result: VerificationResult };
  'verification.failed': { taskId: string; result: VerificationResult };

  // Audit & Telemetry Events
  'audit.logged': { taskId: string; event: string; risk?: ActionRiskLevel; timestamp: number };
};

export type EventListener<T> = (data: T) => void | Promise<void>;
export type WildcardEventListener<Events> = <K extends keyof Events>(event: K, data: Events[K]) => void | Promise<void>;
export type ErrorHandler<Events> = (error: unknown, event: keyof Events, data: unknown) => void;

export interface EmitterOptions<Events> {
  maxListeners?: number;
  errorHandler?: ErrorHandler<Events>;
}

/**
 * Robust, production-grade typed asynchronous event emitter and pub/sub bus.
 * Supports strongly typed events, wildcards, one-time listeners, cancellation/unsubscribing,
 * promise-based event waiting with timeouts, event piping, and serial/parallel execution modes.
 */
export class TypedEventEmitter<Events extends Record<string, any> = AgentEventMap> {
  private listeners: Map<keyof Events, Set<EventListener<any>>> = new Map();
  private onceListeners: Map<keyof Events, Set<EventListener<any>>> = new Map();
  private wildcardListeners: Set<WildcardEventListener<Events>> = new Set();
  private maxListeners: number;
  private errorHandler: ErrorHandler<Events>;

  constructor(options: EmitterOptions<Events> = {}) {
    this.maxListeners = options.maxListeners ?? 50;
    this.errorHandler = options.errorHandler ?? ((err, event) => {
      console.error(`[EventBus] Error in listener for event "${String(event)}":`, err);
    });
  }

  /**
   * Set custom error handler for listener execution errors.
   */
  setErrorHandler(handler: ErrorHandler<Events>): void {
    this.errorHandler = handler;
  }

  /**
   * Set maximum listeners warning threshold.
   */
  setMaxListeners(n: number): void {
    this.maxListeners = n;
  }

  /**
   * Get maximum listeners threshold.
   */
  getMaxListeners(): number {
    return this.maxListeners;
  }

  /**
   * Subscribe to a specific typed event.
   * Returns an unsubscribe function for convenient cleanup.
   */
  on<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const set = this.listeners.get(event)!;
    if (set.size >= this.maxListeners) {
      console.warn(`[EventBus] Warning: Event "${String(event)}" exceeded max listeners threshold (${this.maxListeners}). Possible memory leak.`);
    }
    set.add(listener);
    return () => this.off(event, listener);
  }

  /**
   * Subscribe to a specific typed event once. Automatically unregisters after first trigger.
   * Returns an unsubscribe function.
   */
  once<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): () => void {
    if (!this.onceListeners.has(event)) {
      this.onceListeners.set(event, new Set());
    }
    this.onceListeners.get(event)!.add(listener);

    const wrapped: EventListener<Events[K]> = async (data: Events[K]) => {
      this.off(event, wrapped);
      this.onceListeners.get(event)?.delete(listener);
      await listener(data);
    };

    return this.on(event, wrapped);
  }

  /**
   * Unsubscribe a listener from a specific event.
   */
  off<K extends keyof Events>(event: K, listener: EventListener<Events[K]>): void {
    this.listeners.get(event)?.delete(listener);
    this.onceListeners.get(event)?.delete(listener);
  }

  /**
   * Subscribe to all events passing through this bus.
   * Useful for audit loggers, telemetry collectors, and IPC forwarders.
   */
  onAny(listener: WildcardEventListener<Events>): () => void {
    this.wildcardListeners.add(listener);
    return () => this.offAny(listener);
  }

  /**
   * Unsubscribe a wildcard listener.
   */
  offAny(listener: WildcardEventListener<Events>): void {
    this.wildcardListeners.delete(listener);
  }

  /**
   * Emit an event asynchronously to all registered listeners.
   * Execution of each listener is isolated so one failing listener does not disrupt others.
   */
  async emit<K extends keyof Events>(event: K, data: Events[K]): Promise<void> {
    // 1. Run direct listeners
    const listeners = this.listeners.get(event);
    if (listeners && listeners.size > 0) {
      for (const listener of Array.from(listeners)) {
        try {
          await listener(data);
        } catch (err) {
          this.errorHandler(err, event, data);
        }
      }
    }

    // 2. Run wildcard listeners
    if (this.wildcardListeners.size > 0) {
      for (const wildcard of Array.from(this.wildcardListeners)) {
        try {
          await wildcard(event, data);
        } catch (err) {
          this.errorHandler(err, event, data);
        }
      }
    }
  }

  /**
   * Emit an event to all listeners concurrently using Promise.allSettled.
   */
  async emitParallel<K extends keyof Events>(event: K, data: Events[K]): Promise<PromiseSettledResult<void>[]> {
    const promises: Promise<void>[] = [];

    const listeners = this.listeners.get(event);
    if (listeners) {
      for (const listener of Array.from(listeners)) {
        promises.push(
          Promise.resolve()
            .then(() => listener(data))
            .catch((err) => {
              this.errorHandler(err, event, data);
              throw err;
            })
        );
      }
    }

    for (const wildcard of Array.from(this.wildcardListeners)) {
      promises.push(
        Promise.resolve()
          .then(() => wildcard(event, data))
          .catch((err) => {
            this.errorHandler(err, event, data);
            throw err;
          })
      );
    }

    return Promise.allSettled(promises);
  }

  /**
   * Emit an event sequentially in strict registration order, waiting for each listener promise to settle.
   */
  async emitSerial<K extends keyof Events>(event: K, data: Events[K]): Promise<void> {
    const listeners = this.listeners.get(event);
    if (listeners) {
      for (const listener of Array.from(listeners)) {
        try {
          await listener(data);
        } catch (err) {
          this.errorHandler(err, event, data);
        }
      }
    }

    for (const wildcard of Array.from(this.wildcardListeners)) {
      try {
        await wildcard(event, data);
      } catch (err) {
        this.errorHandler(err, event, data);
      }
    }
  }

  /**
   * Promise-based helper that resolves when a specific event is emitted.
   * Supports an optional timeout and custom filter predicate.
   */
  waitFor<K extends keyof Events>(
    event: K,
    timeoutMs?: number,
    predicate?: (data: Events[K]) => boolean
  ): Promise<Events[K]> {
    return new Promise<Events[K]>((resolve, reject) => {
      let timer: NodeJS.Timeout | undefined;

      const cleanup = () => {
        if (timer) clearTimeout(timer);
        this.off(event, handler);
      };

      const handler: EventListener<Events[K]> = (data: Events[K]) => {
        try {
          if (!predicate || predicate(data)) {
            cleanup();
            resolve(data);
          }
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      this.on(event, handler);

      if (timeoutMs && timeoutMs > 0) {
        timer = setTimeout(() => {
          cleanup();
          reject(new Error(`Timed out waiting for event "${String(event)}" after ${timeoutMs}ms`));
        }, timeoutMs);
      }
    });
  }

  /**
   * Returns the count of registered listeners for an event, or total count across all events if omitted.
   * Note: `once()` listeners are tracked in `onceListeners` purely for bookkeeping, but the actual
   * dispatched listener is the wrapped version stored in `listeners` (added via `on()` inside `once()`).
   * Counting both maps would double-count every pending once-listener, so only `listeners` is summed here.
   */
  listenerCount<K extends keyof Events>(event?: K): number {
    if (event !== undefined) {
      return this.listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const set of this.listeners.values()) {
      total += set.size;
    }
    return total + this.wildcardListeners.size;
  }

  /**
   * Returns list of all event names with active listeners.
   */
  eventNames(): Array<keyof Events> {
    return Array.from(this.listeners.keys()).filter((key) => (this.listeners.get(key)?.size ?? 0) > 0);
  }

  /**
   * Remove all listeners for a given event, or clear all listeners across all events if omitted.
   */
  removeAllListeners<K extends keyof Events>(event?: K): void {
    if (event !== undefined) {
      this.listeners.delete(event);
      this.onceListeners.delete(event);
    } else {
      this.listeners.clear();
      this.onceListeners.clear();
      this.wildcardListeners.clear();
    }
  }

  /**
   * Forward / pipe all events emitted on this bus to a target emitter.
   * Returns an unpipe cleanup function.
   */
  pipe(target: TypedEventEmitter<Events>): () => void {
    const forwarder: WildcardEventListener<Events> = (event, data) => {
      return target.emit(event, data);
    };
    return this.onAny(forwarder);
  }
}
