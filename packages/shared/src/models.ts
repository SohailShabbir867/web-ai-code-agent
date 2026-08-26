/**
 * Task Categories supported by the Web AI Code Agent
 */
export type TaskType =
  | 'debug'
  | 'explain'
  | 'refactor'
  | 'create_api'
  | 'security_review'
  | 'generate_tests'
  | 'custom';

/**
 * 15-State Task Lifecycle State Machine
 */
export type TaskStatus =
  | 'CREATED'
  | 'ANALYZING'
  | 'COLLECTING_CONTEXT'
  | 'PLANNING'
  | 'SELECTING_PROVIDER'
  | 'SENDING'
  | 'WAITING_RESPONSE'
  | 'PARSING'
  | 'VALIDATING'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'VERIFYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'RETRYING'
  | 'CANCELLED';

/**
 * Action risk classification levels
 */
export type ActionRiskLevel = 'low' | 'medium' | 'high' | 'critical';

/**
 * Supported file, terminal, diagnostic and git action types
 */
export type ActionType =
  | 'file.read'
  | 'file.write'
  | 'file.create'
  | 'file.delete'
  | 'file.rename'
  | 'file.patch'
  | 'search.workspace'
  | 'symbol.find'
  | 'diagnostics.get'
  | 'terminal.run'
  | 'test.run'
  | 'git.status'
  | 'git.diff'
  | 'git.checkpoint'
  | 'git.rollback';

/**
 * Standard unified diff patch structure
 */
export interface PatchHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: string[];
}

export interface FilePatch {
  path: string;
  originalContent?: string;
  modifiedContent?: string;
  rawPatch?: string;
  hunks?: PatchHunk[];
}

/**
 * Structured Action Payload produced by AI reasoning and dispatched to Action Engine
 */
export interface ActionPayload {
  id: string;
  type: ActionType;
  path?: string;
  targetPath?: string;
  content?: string;
  patch?: string;
  command?: string;
  query?: string;
  risk: ActionRiskLevel;
  description: string;
  metadata?: Record<string, unknown>;
}

/**
 * Execution outcome of an ActionPayload
 */
export interface ActionResult {
  actionId: string;
  success: boolean;
  output?: unknown;
  error?: string;
  durationMs: number;
}

/**
 * Code Diagnostics Model
 */
export type DiagnosticSeverity = 'error' | 'warning' | 'info' | 'hint';

export interface DiagnosticItem {
  file: string;
  range: {
    startLine: number;
    startChar: number;
    endLine: number;
    endChar: number;
  };
  severity: DiagnosticSeverity;
  message: string;
  code?: string | number;
  source?: string;
}

/**
 * Verification outcome of tests/linting after an action cycle
 */
export interface VerificationResult {
  passed: boolean;
  summary: string;
  errors?: string[];
  diagnostics?: DiagnosticItem[];
  testOutput?: string;
  durationMs?: number;
}

/**
 * Standardized Agent Error Code System
 */
export type ErrorCode =
  | 'PROTOCOL_ERROR'
  | 'BROWSER_ERROR'
  | 'PROVIDER_ERROR'
  | 'AUTH_ERROR'
  | 'TIMEOUT'
  | 'PARSER_ERROR'
  | 'SCHEMA_ERROR'
  | 'ACTION_ERROR'
  | 'PERMISSION_ERROR'
  | 'WORKSPACE_ERROR'
  | 'TERMINAL_ERROR'
  | 'STORAGE_ERROR'
  | 'VERIFICATION_ERROR';

export interface AgentError {
  code: ErrorCode;
  message: string;
  retryable: boolean;
  taskId?: string;
  details?: Record<string, unknown>;
  timestamp: number;
}

/**
 * Local Workspace & Project Definition
 */
export interface WorkspaceInfo {
  id: string;
  rootPath: string;
  name: string;
  packageManager: 'pnpm' | 'npm' | 'yarn' | 'bun' | 'unknown';
}

/**
 * User Session in VS Code
 */
export interface UserSession {
  id: string;
  workspaceId: string;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

/**
 * Task Execution Metrics
 */
export interface TaskMetrics {
  startTime: number;
  endTime?: number;
  durationMs?: number;
  tokenUsageEstimate?: number;
  iterationsCount: number;
}

/**
 * Full Agent Task Entity
 */
export interface AgentTask {
  id: string;
  workspaceId: string;
  sessionId: string;
  prompt: string;
  taskType: TaskType;
  status: TaskStatus;
  providerId?: string;
  iteration: number;
  maxIterations: number;
  proposedActions: ActionPayload[];
  executedActions: ActionResult[];
  metrics?: TaskMetrics;
  createdAt: number;
  updatedAt: number;
  error?: AgentError | string;
}

/**
 * Audit Log Event Entry
 */
export interface AuditLogEntry {
  id: string;
  taskId: string;
  timestamp: number;
  event: string;
  risk?: ActionRiskLevel;
  details: Record<string, unknown>;
}
