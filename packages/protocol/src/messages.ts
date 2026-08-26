import type { TaskType, ActionPayload, ActionResult, TaskStatus, ActionRiskLevel, ErrorCode } from '@web-ai-code-agent/shared';

/**
 * ============================================================================
 * PART 3 — Versioned Wire Protocol & Message Serialization
 * ----------------------------------------------------------------------------
 * Defines the versioned JSON IPC wire format used for:
 *   1. Extension  <-> Agent Brain     (apps/extension <-> apps/agent)
 *   2. Agent Brain <-> Browser Worker (apps/agent <-> apps/browser-worker)
 *
 * Design goals:
 *   - Every message on the wire is versioned so older/newer peers can detect
 *     and reject incompatible payloads instead of silently misparsing them.
 *   - The message `type` discriminates the exact `payload` shape at the type
 *     level (discriminated union), so consumers get full narrowing instead
 *     of `unknown`/`any` after a switch on `type`.
 *   - All data crossing this boundary is UNTRUSTED (per AI_INSTRUCTIONS.md
 *     Golden Rule #3). This module therefore ships runtime validators
 *     (`isProtocolMessage`, `parseProtocolMessage`) in addition to compile
 *     time types, so IPC boundaries and AI-produced JSON never reach
 *     downstream code unchecked.
 * ============================================================================
 */

/** Current wire protocol version. Bump on any breaking payload change. */
export const PROTOCOL_VERSION = 1;

/** Oldest protocol version this build can still deserialize (for graceful migration). */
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

/**
 * Base envelope shared by every message on the wire.
 * `T` is the payload shape; concrete messages use `ProtocolMessageOf<Type>`
 * below to get full discrimination on `type`.
 */
export interface ProtocolMessage<T = unknown> {
  version: number;
  type: MessageType;
  requestId: string;
  timestamp: string;
  payload: T;
}

// ----------------------------------------------------------------------------
// Payload Definitions
// ----------------------------------------------------------------------------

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

/**
 * Maps each `MessageType` to its exact payload shape.
 * Adding a new message type without updating this map is a compile error
 * anywhere `ProtocolMessageOf<T>` is used, which keeps the union exhaustive.
 */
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

/** A fully-discriminated protocol message for a specific `MessageType`. */
export type ProtocolMessageOf<K extends MessageType> = ProtocolMessage<ProtocolPayloadMap[K]> & { type: K };

/** Union of every concrete, discriminated protocol message. Switch on `.type` to narrow `.payload`. */
export type AnyProtocolMessage = { [K in MessageType]: ProtocolMessageOf<K> }[MessageType];

// ----------------------------------------------------------------------------
// Construction
// ----------------------------------------------------------------------------

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

/**
 * Builds a versioned, timestamped, discriminated protocol message.
 */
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

// ----------------------------------------------------------------------------
// Runtime Validation (untrusted-boundary guards)
// ----------------------------------------------------------------------------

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

/**
 * Structural check that a value has the shape of a `ProtocolMessage` envelope,
 * WITHOUT validating the payload's internal shape. Use `parseProtocolMessage`
 * when you need the payload validated and narrowed too.
 */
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

/** Minimal required keys per payload type, used for cheap structural validation. */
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

/**
 * Parses and validates an arbitrary value (already-parsed JSON, e.g. from
 * `JSON.parse` or an IPC transport) into a fully-typed `AnyProtocolMessage`.
 * Never throws — returns a discriminated result so callers can handle
 * malformed/hostile input from the wire without try/catch control flow.
 */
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

/**
 * Convenience wrapper: parses a raw JSON string off the wire directly into
 * a validated protocol message. Isolates `JSON.parse` failures from
 * structural validation failures via distinct error codes.
 */
export function parseProtocolMessageJSON(raw: string): ProtocolParseResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (err) {
    return { ok: false, code: 'INVALID_JSON', reason: err instanceof Error ? err.message : 'Failed to parse JSON.' };
  }
  return parseProtocolMessage(value);
}

/** Serializes a protocol message to a JSON string ready for the wire. */
export function serializeProtocolMessage(message: AnyProtocolMessage): string {
  return JSON.stringify(message);
}

// ----------------------------------------------------------------------------
// Type Guards per Message Type (for exhaustive `switch (msg.type)` narrowing)
// ----------------------------------------------------------------------------

export function isMessageOfType<K extends MessageType>(
  message: AnyProtocolMessage,
  type: K
): message is ProtocolMessageOf<K> {
  return message.type === type;
}

// ----------------------------------------------------------------------------
// Markdown Fence Extraction Helper
// ----------------------------------------------------------------------------
// Web AI responses often wrap JSON action payloads in conversational markdown
// (see AI_INSTRUCTIONS.md, Scenario B). This helper extracts the first fenced
// ```json (or plain ```) code block from raw model text so it can be handed
// to `parseProtocolMessageJSON` or the orchestrator's action-payload parser.

/**
 * Extracts the contents of the first fenced code block (```json ... ``` or
 * plain ``` ... ```) from a raw string. Returns `null` if no fence is found,
 * in which case callers should fall back to treating the entire trimmed
 * string as a JSON candidate.
 */
export function extractFencedCodeBlock(rawText: string, language?: string): string | null {
  const languagePattern = language ? language : '(?:json)?';
  const fenceRegex = new RegExp('```' + languagePattern + '\\s*([\\s\\S]*?)```', 'i');
  const match = rawText.match(fenceRegex);
  return match ? match[1].trim() : null;
}

/**
 * Best-effort extraction of a JSON candidate string from raw AI model output:
 * 1. Prefer a ```json fenced block.
 * 2. Fall back to any fenced block.
 * 3. Fall back to the trimmed raw text itself.
 * Does not parse or validate — pair with `JSON.parse` / `parseProtocolMessage`.
 */
export function extractJSONCandidate(rawText: string): string {
  const jsonFence = extractFencedCodeBlock(rawText, 'json');
  if (jsonFence) return jsonFence;
  const anyFence = extractFencedCodeBlock(rawText);
  if (anyFence) return anyFence;
  return rawText.trim();
}
