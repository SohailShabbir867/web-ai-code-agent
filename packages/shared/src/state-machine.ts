import type { TaskStatus } from './models.js';

/**
 * Valid directed state transitions for the 16-State Task Lifecycle
 */
export const VALID_TASK_STATE_TRANSITIONS: Record<TaskStatus, readonly TaskStatus[]> = {
  CREATED: ['ANALYZING', 'CANCELLED', 'FAILED'],
  ANALYZING: ['COLLECTING_CONTEXT', 'PLANNING', 'CANCELLED', 'FAILED'],
  COLLECTING_CONTEXT: ['PLANNING', 'SELECTING_PROVIDER', 'CANCELLED', 'FAILED'],
  PLANNING: ['SELECTING_PROVIDER', 'AWAITING_APPROVAL', 'CANCELLED', 'FAILED'],
  SELECTING_PROVIDER: ['SENDING', 'CANCELLED', 'FAILED', 'RETRYING'],
  SENDING: ['WAITING_RESPONSE', 'CANCELLED', 'FAILED', 'RETRYING'],
  WAITING_RESPONSE: ['PARSING', 'CANCELLED', 'FAILED', 'RETRYING'],
  PARSING: ['VALIDATING', 'CANCELLED', 'FAILED', 'RETRYING'],
  VALIDATING: ['AWAITING_APPROVAL', 'EXECUTING', 'CANCELLED', 'FAILED', 'RETRYING'],
  AWAITING_APPROVAL: ['EXECUTING', 'CANCELLED', 'FAILED'],
  EXECUTING: ['VERIFYING', 'COMPLETED', 'CANCELLED', 'FAILED'],
  VERIFYING: ['COMPLETED', 'RETRYING', 'CANCELLED', 'FAILED'],
  RETRYING: ['ANALYZING', 'PLANNING', 'SELECTING_PROVIDER', 'SENDING', 'CANCELLED', 'FAILED'],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
};

/**
 * Terminal statuses that signify task completion or termination
 */
export const TERMINAL_TASK_STATUSES: readonly TaskStatus[] = ['COMPLETED', 'FAILED', 'CANCELLED'];

/**
 * Check if a task status is terminal
 */
export function isTerminalState(status: TaskStatus): boolean {
  return TERMINAL_TASK_STATUSES.includes(status);
}

/**
 * Check if a state transition is valid according to the state machine
 */
export function isValidTaskStateTransition(from: TaskStatus, to: TaskStatus): boolean {
  // Terminal states permit no further transitions, including a self-loop back to the same terminal state.
  if (isTerminalState(from)) return false;
  if (from === to) return true;
  const allowed = VALID_TASK_STATE_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

/**
 * Assert that a state transition is allowed, throwing an error if invalid
 */
export function assertValidTaskStateTransition(taskId: string, from: TaskStatus, to: TaskStatus): void {
  if (!isValidTaskStateTransition(from, to)) {
    throw new Error(
      `InvalidTaskStateTransition: Task "${taskId}" cannot transition from status "${from}" to "${to}". Allowed transitions: [${(
        VALID_TASK_STATE_TRANSITIONS[from] || []
      ).join(', ')}]`,
    );
  }
}
