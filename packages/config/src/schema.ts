export type PermissionMode = 'READ_ONLY' | 'SUGGEST' | 'INTERACTIVE' | 'TRUSTED';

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
    autoApply: false,
  },
  security: {
    permissionMode: 'SUGGEST',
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

  // Deep-merge providers: merge individual provider fields instead of
  // replacing the entire object so partial overrides preserve existing keys.
  const mergedProviders = { ...base.providers };
  if (override.providers) {
    for (const [key, val] of Object.entries(override.providers)) {
      mergedProviders[key] = mergedProviders[key]
        ? { ...mergedProviders[key], ...val }
        : val;
    }
  }

  return {
    agent: {
      ...base.agent,
      ...(override.agent || {}),
    },
    security: {
      ...base.security,
      ...(override.security || {}),
    },
    providers: mergedProviders,
  };
}
