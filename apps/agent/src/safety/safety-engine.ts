import type { ActionPayload } from '@web-ai-code-agent/shared';
import type { SecurityPolicyConfig } from '@web-ai-code-agent/config';

export class SafetyEngine {
  constructor(private policy: SecurityPolicyConfig) {}

  validateAction(action: ActionPayload): { allowed: boolean; requiresApproval: boolean; reason?: string } {
    if (action.risk === 'critical') {
      return { allowed: true, requiresApproval: true, reason: 'Critical risk action requires explicit user approval' };
    }

    if (action.type === 'file.delete' && this.policy.requireApprovalForDelete) {
      return { allowed: true, requiresApproval: true, reason: 'File deletion requires approval' };
    }

    if (action.type === 'terminal.run' && !this.policy.allowTerminal) {
      return { allowed: false, requiresApproval: false, reason: 'Terminal execution disabled by policy' };
    }

    if (this.policy.permissionMode === 'SUGGEST') {
      return { allowed: true, requiresApproval: action.risk !== 'low', reason: 'Suggest mode requires approval for medium/high changes' };
    }

    if (this.policy.permissionMode === 'READ_ONLY' && action.type !== 'file.read' && action.type !== 'git.status') {
      return { allowed: false, requiresApproval: false, reason: 'Read-only mode forbids mutating actions' };
    }

    return { allowed: true, requiresApproval: false };
  }
}
