export type TaskType =
  | 'debug'
  | 'explain'
  | 'refactor'
  | 'create_api'
  | 'security_review'
  | 'generate_tests'
  | 'custom';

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

export type ActionRiskLevel = 'low' | 'medium' | 'high' | 'critical';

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
}

export interface ActionResult {
  actionId: string;
  success: boolean;
  output?: unknown;
  error?: string;
  durationMs: number;
}

export interface VerificationResult {
  passed: boolean;
  summary: string;
  errors?: string[];
  diagnostics?: unknown[];
}

export interface UserSession {
  id: string;
  workspacePath: string;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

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
  createdAt: number;
  updatedAt: number;
  error?: string;
}

export interface AuditLogEntry {
  id: string;
  taskId: string;
  timestamp: number;
  event: string;
  risk?: ActionRiskLevel;
  details: Record<string, unknown>;
}
