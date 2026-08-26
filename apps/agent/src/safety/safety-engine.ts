import type { ActionPayload } from '@web-ai-code-agent/shared';
import type { SecurityPolicyConfig } from '@web-ai-code-agent/config';

export interface ValidationResult {
  allowed: boolean;
  requiresApproval: boolean;
  reason?: string;
}

/**
 * SafetyEngine — validates AI-proposed actions against a security policy.
 *
 * Key fixes:
 * - CRITICAL risk actions are BLOCKED by default (not just flagged for approval).
 *   Only AUTONOMOUS mode permits critical actions (with approval).
 * - Shell injection guard on terminal commands.
 * - Path traversal detection.
 */
export class SafetyEngine {
  constructor(private policy: SecurityPolicyConfig) {}

  validateAction(action: ActionPayload): ValidationResult {
    // READ_ONLY mode: only allow read operations
    if (this.policy.permissionMode === 'READ_ONLY') {
      const readOnlyAllowed = ['file.read', 'git.status', 'git.diff', 'search.workspace', 'symbol.find', 'diagnostics.get'];
      if (!readOnlyAllowed.includes(action.type)) {
        return { allowed: false, requiresApproval: false, reason: 'Read-only mode forbids mutating actions' };
      }
    }

    // Block file operations that escape the workspace boundary
    if (!this.policy.allowOutsideWorkspace && action.path) {
      if (action.path.includes('..') || action.path.startsWith('/') || /^[A-Za-z]:/.test(action.path)) {
        return {
          allowed: false,
          requiresApproval: false,
          reason: 'File path escapes workspace boundary (allowOutsideWorkspace=false)',
        };
      }
    }

    // Shell injection guard for terminal commands
    if (action.type === 'terminal.run' && action.command) {
      const injectionPatterns = [
        /&&\s*rm\b/i,
        /;\s*rm\b/i,
        /\|\s*bash\b/i,
        /\|\s*sh\b/i,
        /`[^`]+`/,        // backtick subshell
        /\$\([^)]+\)/,    // $() subshell
      ];
      for (const pattern of injectionPatterns) {
        if (pattern.test(action.command)) {
          return { allowed: false, requiresApproval: false, reason: `Potential shell injection detected in command: "${action.command.substring(0, 80)}"` };
        }
      }
    }

    // Terminal execution policy
    if (action.type === 'terminal.run' && !this.policy.allowTerminal) {
      return { allowed: false, requiresApproval: false, reason: 'Terminal execution disabled by policy' };
    }

    // CRITICAL risk: blocked in DEFAULT and SUGGEST modes; allowed with approval in AUTONOMOUS
    if (action.risk === 'critical') {
      if (this.policy.permissionMode === 'AUTONOMOUS') {
        return { allowed: true, requiresApproval: true, reason: 'Critical risk action requires explicit user approval even in autonomous mode' };
      }
      return { allowed: false, requiresApproval: false, reason: 'Critical risk actions are blocked in non-autonomous mode' };
    }

    // File deletion approval gate
    if (action.type === 'file.delete' && this.policy.requireApprovalForDelete) {
      return { allowed: true, requiresApproval: true, reason: 'File deletion requires approval per policy' };
    }

    // High-risk terminal commands require approval when configured
    if (action.type === 'terminal.run' && this.policy.requireApprovalForDestructiveTerminal && action.risk === 'high') {
      return { allowed: true, requiresApproval: true, reason: 'Destructive terminal command requires approval per policy' };
    }

    // SUGGEST mode: require approval for anything not low-risk
    if (this.policy.permissionMode === 'SUGGEST') {
      return {
        allowed: true,
        requiresApproval: action.risk !== 'low',
        reason: action.risk !== 'low' ? 'Suggest mode requires approval for medium/high risk changes' : undefined,
      };
    }

    return { allowed: true, requiresApproval: false };
  }
}