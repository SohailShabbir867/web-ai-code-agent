/**
 * Permission modes define how strictly the agent requires approval for actions.
 *
 * READ_ONLY   - Only read operations allowed (file.read, git.status, git.diff, search.*)
 * SUGGEST     - Propose actions but require explicit approval for anything medium-risk or above
 * INTERACTIVE - Auto-approve low/medium risk; require approval for high risk; block critical
 * AUTONOMOUS  - Auto-approve all allowed actions; still blocks critical unless explicitly unlocked
 * TRUSTED     - Full trust; skip all approval gates (development/testing only)
 */
export type PermissionMode = 'READ_ONLY' | 'SUGGEST' | 'INTERACTIVE' | 'AUTONOMOUS' | 'TRUSTED';

export interface SecurityPolicyConfig {
  permissionMode: PermissionMode;
  allowTerminal: boolean;
  requireApprovalForDelete: boolean;
  requireApprovalForDestructiveTerminal: boolean;
  allowOutsideWorkspace: boolean;
  maxIterations: number;
}

export interface ProviderConfigItem {
  enabled: boolean;
  priority: number;
}

export interface AppConfig {
  agent: {
    maxIterations: number;
    autoApply: boolean;
  };
  security: SecurityPolicyConfig;
  providers: Record<string, ProviderConfigItem>;
}

export const defaultAppConfig: AppConfig = {
  agent: {
    maxIterations: 5,
    autoApply: true, // Auto-apply low/medium risk actions by default in CLI
  },
  security: {
    permissionMode: 'INTERACTIVE', // Sensible default: approve high-risk only
    allowTerminal: true,
    requireApprovalForDelete: true,
    requireApprovalForDestructiveTerminal: true,
    allowOutsideWorkspace: false,
    maxIterations: 5,
  },
  providers: {
    'chatgpt-web': { enabled: true, priority: 1 },
    'deepseek-web': { enabled: true, priority: 2 },
    'gemini-web': { enabled: true, priority: 3 },
    'claude-web': { enabled: true, priority: 4 },
    'mock-provider': { enabled: true, priority: 99 },
  },
};

export function mergeAppConfig(base: AppConfig, override?: Partial<AppConfig>): AppConfig {
  if (!override) return base;

  const mergedProviders = { ...base.providers };
  if (override.providers) {
    for (const [key, val] of Object.entries(override.providers)) {
      mergedProviders[key] = mergedProviders[key]
        ? { ...mergedProviders[key], ...val }
        : val;
    }
  }

  return {
    agent: { ...base.agent, ...(override.agent || {}) },
    security: { ...base.security, ...(override.security || {}) },
    providers: mergedProviders,
  };
}