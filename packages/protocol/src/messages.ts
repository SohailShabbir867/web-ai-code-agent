import type { TaskType, ActionPayload, ActionResult, TaskStatus, ActionRiskLevel, ErrorCode } from '@web-ai-code-agent/shared';

/**
 * ============================================================================
 * PART 3 — Versioned Wire Protocol & Message Serialization
 * ----------------------------------------------------------------------------
 * Defines the versioned JSON IPC wire format used for:
 *   1. Extension  <-> Agent Brain     (apps/extension <-> apps/agent)
 *   2. Agent Brain <-> Browser Worker (apps/agent <-> apps/browser-worker)
 * ============================================================================
 */

export const PROTOCOL_VERSION = 1;
export const MIN_SUPPORTED_PROTOCOL_VERSION = 1;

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

export interface TaskCancelPayload {
  taskId: string;
  reason?: string;
}

export interface TaskProgressPayload {
  taskId: string;
  status: TaskStatus;
  iteration: number;
  message?: string;
}

export interface TaskCompletedPayload {
  taskId: string;
  durationMs: number;
  executedActions: ActionResult[];
  summary?: string;
}

export interface TaskFailedPayload {
  taskId: string;
  code: ErrorCode;
  message: string;
  retryable: boolean;
  iteration?: number;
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

export interface WorkerHealthPayload {
  sessionId: string;
  providerId: string;
  healthy: boolean;
  latencyMs?: number;
  message?: string;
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

export interface ErrorPayload {
  code: ErrorCode;
  message: string;
  retryable: boolean;
  taskId?: string;
  details?: Record<string, unknown>;
}

export interface ProtocolPayloadMap {
  'task.create': TaskCreatePayload;
  'task.cancel': TaskCancelPayload;
  'task.progress': TaskProgressPayload;
  'task.completed': TaskCompletedPayload;
  'task.failed': TaskFailedPayload;
  'diff.preview': DiffPreviewPayload;
  'approval.request': ApprovalRequestPayload;
  'approval.response': ApprovalResponsePayload;
  'provider.status': ProviderStatusPayload;
  'worker.prompt': WorkerPromptPayload;
  'worker.response': WorkerResponsePayload;
  'worker.health': WorkerHealthPayload;
  error: ErrorPayload;
}

export type ProtocolMessageOf<K extends MessageType> = ProtocolMessage<ProtocolPayloadMap[K]> & { type: K };
export type AnyProtocolMessage = { [K in MessageType]: ProtocolMessageOf<K> }[MessageType];

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

export function createProtocolMessage<K extends MessageType>(
  type: K,
  payload: ProtocolPayloadMap[K],
  requestId: string = generateRequestId()
): ProtocolMessageOf<K> {
  return {
    version: PROTOCOL_VERSION,
    type,
    requestId,
    timestamp: new Date().toISOString(),
    payload,
  } as ProtocolMessageOf<K>;
}

const VALID_MESSAGE_TYPES: ReadonlySet<MessageType> = new Set<MessageType>([
  'task.create',
  'task.cancel',
  'task.progress',
  'task.completed',
  'task.failed',
  'diff.preview',
  'approval.request',
  'approval.response',
  'provider.status',
  'worker.prompt',
  'worker.response',
  'worker.health',
  'error',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isProtocolMessage(value: unknown): value is ProtocolMessage<unknown> {
  if (!isPlainObject(value)) return false;
  const { version, type, requestId, timestamp, payload } = value;
  if (typeof version !== 'number') return false;
  if (typeof type !== 'string' || !VALID_MESSAGE_TYPES.has(type as MessageType)) return false;
  if (typeof requestId !== 'string' || requestId.length === 0) return false;
  if (typeof timestamp !== 'string' || Number.isNaN(Date.parse(timestamp))) return false;
  if (payload === undefined) return false;
  return true;
}

export type ProtocolParseErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_ENVELOPE'
  | 'UNSUPPORTED_VERSION'
  | 'UNKNOWN_MESSAGE_TYPE'
  | 'INVALID_PAYLOAD';

export interface ProtocolParseSuccess {
  ok: true;
  message: AnyProtocolMessage;
}

export interface ProtocolParseFailure {
  ok: false;
  code: ProtocolParseErrorCode;
  reason: string;
}

export type ProtocolParseResult = ProtocolParseSuccess | ProtocolParseFailure;

const REQUIRED_PAYLOAD_KEYS: Record<MessageType, string[]> = {
  'task.create': ['taskType', 'prompt', 'workspacePath'],
  'task.cancel': ['taskId'],
  'task.progress': ['taskId', 'status', 'iteration'],
  'task.completed': ['taskId', 'durationMs', 'executedActions'],
  'task.failed': ['taskId', 'code', 'message', 'retryable'],
  'diff.preview': ['taskId', 'files'],
  'approval.request': ['taskId', 'actions', 'risk', 'reason'],
  'approval.response': ['taskId', 'approved'],
  'provider.status': ['providerId', 'name', 'status', 'capabilities'],
  'worker.prompt': ['taskId', 'providerId', 'prompt'],
  'worker.response': ['taskId', 'providerId', 'rawText', 'durationMs', 'success'],
  'worker.health': ['sessionId', 'providerId', 'healthy'],
  error: ['code', 'message', 'retryable'],
};

function hasRequiredKeys(payload: unknown, keys: string[]): payload is Record<string, unknown> {
  if (!isPlainObject(payload)) return false;
  return keys.every((key) => key in payload);
}

export function parseProtocolMessage(value: unknown): ProtocolParseResult {
  if (!isPlainObject(value)) {
    return { ok: false, code: 'INVALID_ENVELOPE', reason: 'Message is not a JSON object.' };
  }

  if (!isProtocolMessage(value)) {
    return {
      ok: false,
      code: 'INVALID_ENVELOPE',
      reason: 'Message envelope is missing required fields (version, type, requestId, timestamp, payload).',
    };
  }

  if (value.version < MIN_SUPPORTED_PROTOCOL_VERSION || value.version > PROTOCOL_VERSION) {
    return {
      ok: false,
      code: 'UNSUPPORTED_VERSION',
      reason: `Protocol version ${value.version} is not supported (expected ${MIN_SUPPORTED_PROTOCOL_VERSION}-${PROTOCOL_VERSION}).`,
    };
  }

  const type = value.type as MessageType;
  if (!VALID_MESSAGE_TYPES.has(type)) {
    return { ok: false, code: 'UNKNOWN_MESSAGE_TYPE', reason: `Unknown message type "${String(value.type)}".` };
  }

  const requiredKeys = REQUIRED_PAYLOAD_KEYS[type];
  if (!hasRequiredKeys(value.payload, requiredKeys)) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      reason: `Payload for message type "${type}" is missing required fields: ${requiredKeys.join(', ')}.`,
    };
  }

  return { ok: true, message: value as AnyProtocolMessage };
}

export function parseProtocolMessageJSON(raw: string): ProtocolParseResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (err) {
    return { ok: false, code: 'INVALID_JSON', reason: err instanceof Error ? err.message : 'Failed to parse JSON.' };
  }
  return parseProtocolMessage(value);
}

export function serializeProtocolMessage(message: AnyProtocolMessage): string {
  return JSON.stringify(message);
}

export function isMessageOfType<K extends MessageType>(
  message: AnyProtocolMessage,
  type: K
): message is Extract<AnyProtocolMessage, { type: K }> {
  return message.type === type;
}

export function extractFencedCodeBlock(rawText: string, language?: string): string | null {
  const languagePattern = language ? language : '(?:json)?';
  const fenceRegex = new RegExp('```' + languagePattern + '\\s*([\\s\\S]*?)```', 'i');
  const match = rawText.match(fenceRegex);
  return match ? match[1].trim() : null;
}

/**
 * Intelligent JSON Repair algorithm designed for LLM outputs.
 * Cleans conversational preambles, trailing commas, and unquoted keys.
 */
export function repairJSON(raw: string): string {
  let cleaned = raw.trim();

  // Find boundaries of outer JSON object or array
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let startIdx = -1;

  if (firstBrace !== -1 && firstBracket !== -1) {
    startIdx = Math.min(firstBrace, firstBracket);
  } else if (firstBrace !== -1) {
    startIdx = firstBrace;
  } else if (firstBracket !== -1) {
    startIdx = firstBracket;
  }

  if (startIdx !== -1) {
    // Match closing delimiter to the opening character to avoid picking a
    // stray bracket/brace from trailing conversational text.
    const openChar = cleaned[startIdx];
    const closeChar = openChar === '{' ? '}' : ']';
    const endIdx = cleaned.lastIndexOf(closeChar);

    if (endIdx > startIdx) {
      cleaned = cleaned.substring(startIdx, endIdx + 1);
    }
  }

  // Remove trailing commas before closing braces/brackets.
  // Use a simple state machine to skip characters inside JSON string literals
  // so we don't corrupt values like  "message": "Wait, }".
  let result = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (escaped) {
      result += ch;
      escaped = false;
      continue;
    }

    if (ch === '\\' && inString) {
      result += ch;
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      result += ch;
      continue;
    }

    if (!inString && ch === ',') {
      // Look ahead past any whitespace for a closing ] or }
      let j = i + 1;
      while (j < cleaned.length && /\s/.test(cleaned[j])) j++;
      if (j < cleaned.length && (cleaned[j] === '}' || cleaned[j] === ']')) {
        // Skip the trailing comma (and the whitespace after it will be kept naturally)
        continue;
      }
    }

    result += ch;
  }

  return result;
}

/**
 * Extracts and repairs a JSON candidate string from raw AI model output.
 */
export function extractJSONCandidate(rawText: string): string {
  const jsonFence = extractFencedCodeBlock(rawText, 'json');
  if (jsonFence) return repairJSON(jsonFence);
  const anyFence = extractFencedCodeBlock(rawText);
  if (anyFence) return repairJSON(anyFence);
  return repairJSON(rawText);
}

/**
 * Safely parses model output into target object with automatic repair.
 */
export function safeParseModelJSON<T = unknown>(rawText: string, fallback: T): T {
  try {
    const candidate = extractJSONCandidate(rawText);
    return JSON.parse(candidate) as T;
  } catch {
    return fallback;
  }
}
