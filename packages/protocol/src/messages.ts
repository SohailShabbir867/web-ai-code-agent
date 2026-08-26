import type { TaskType, ActionPayload, ActionResult, TaskStatus, ActionRiskLevel } from '@web-ai-code-agent/shared';

export const PROTOCOL_VERSION = 1;

export type MessageType =
  | 'task.create'
  | 'task.cancel'
  | 'task.progress'
  | 'task.completed'
  | 'task.failed'
  | 'diff.preview'
  | 'approval.request'
  | 'approval.response'
  | 'provider.status'
  | 'worker.prompt'
  | 'worker.response'
  | 'worker.health'
  | 'error';

export interface ProtocolMessage<T = unknown> {
  version: number;
  type: MessageType;
  requestId: string;
  timestamp: string;
  payload: T;
}

export interface TaskCreatePayload {
  taskType: TaskType;
  prompt: string;
  workspacePath: string;
  currentFile?: string;
  selection?: {
    startLine: number;
    endLine: number;
    text: string;
  };
  diagnostics?: Array<{
    file: string;
    message: string;
    severity: string;
    line: number;
  }>;
}

export interface TaskProgressPayload {
  taskId: string;
  status: TaskStatus;
  iteration: number;
  message?: string;
}

export interface ApprovalRequestPayload {
  taskId: string;
  actions: ActionPayload[];
  risk: ActionRiskLevel;
  reason: string;
}

export interface ApprovalResponsePayload {
  taskId: string;
  approved: boolean;
  approvedActionIds?: string[];
  rejectedReason?: string;
}

export interface DiffPreviewPayload {
  taskId: string;
  files: Array<{
    path: string;
    originalContent?: string;
    modifiedContent?: string;
    patch: string;
  }>;
}

export interface WorkerPromptPayload {
  taskId: string;
  providerId: string;
  prompt: string;
  timeoutMs?: number;
}

export interface WorkerResponsePayload {
  taskId: string;
  providerId: string;
  rawText: string;
  durationMs: number;
  success: boolean;
  error?: string;
}

export interface ProviderStatusPayload {
  providerId: string;
  name: string;
  status: 'ready' | 'busy' | 'error' | 'unauthenticated';
  capabilities: {
    supportsStreaming: boolean;
    supportsAttachments: boolean;
    supportsLongContext: boolean;
    supportsCode: boolean;
    supportsImages: boolean;
  };
}

export function createProtocolMessage<T>(type: MessageType, payload: T, requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`): ProtocolMessage<T> {
  return {
    version: PROTOCOL_VERSION,
    type,
    requestId,
    timestamp: new Date().toISOString(),
    payload,
  };
}
