import type { ActionPayload } from '@web-ai-code-agent/shared';
import type { SecurityPolicyConfig } from '@web-ai-code-agent/config';

export class SafetyEngine {
  constructor(private policy: SecurityPolicyConfig) {}

  validateAction(action: ActionPayload): { allowed: boolean; requiresApproval: boolean; reason?: string } {
    // READ_ONLY mode blocks all mutating actions upfront
    if (this.policy.permissionMode === 'READ_ONLY' && action.type !== 'file.read' && action.type !== 'git.status' && action.type !== 'git.diff') {
      return { allowed: false, requiresApproval: false, reason: 'Read-only mode forbids mutating actions' };
    }

    // Block file operations that escape the workspace boundary
    if (!this.policy.allowOutsideWorkspace && action.path) {
      if (action.path.includes('..') || action.path.startsWith('/') || /^[A-Za-z]:/.test(action.path)) {
        return { allowed: false, requiresApproval: false, reason: 'File path escapes workspace boundary and outside-workspace access is disabled' };
      }
    }

    if (action.risk === 'critical') {
      return { allowed: true, requiresApproval: true, reason: 'Critical risk action requires explicit user approval' };
    }

    if (action.type === 'file.delete' && this.policy.requireApprovalForDelete) {
      return { allowed: true, requiresApproval: true, reason: 'File deletion requires approval' };
    }

    if (action.type === 'terminal.run' && !this.policy.allowTerminal) {
      return { allowed: false, requiresApproval: false, reason: 'Terminal execution disabled by policy' };
    }

    // Enforce approval for destructive terminal commands (high risk — critical is already handled above)
    if (action.type === 'terminal.run' && this.policy.requireApprovalForDestructiveTerminal && action.risk === 'high') {
      return { allowed: true, requiresApproval: true, reason: 'Destructive terminal command requires approval per security policy' };
    }

    if (this.policy.permissionMode === 'SUGGEST') {
      return { allowed: true, requiresApproval: action.risk !== 'low', reason: 'Suggest mode requires approval for medium/high changes' };
    }

    return { allowed: true, requiresApproval: false };
  }
}
