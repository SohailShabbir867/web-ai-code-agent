import type { TaskType } from '@web-ai-code-agent/shared';
import type { WebAIProvider } from '@web-ai-code-agent/provider-sdk';

/**
 * ModelRouter — selects the best available AI provider for a given task type.
 *
 * Routing priority:
 * 1. If a specific provider ID is requested and it's healthy, use it.
 * 2. Otherwise, route by task type capabilities.
 * 3. Fall back to the first available healthy provider.
 * 4. Final fallback: mock-provider (always available).
 */
export class ModelRouter {
  constructor(private providers: Map<string, WebAIProvider>) {}

  /** Synchronous fast-path: used by tests and simple non-async contexts */
  selectProvider(taskType: TaskType, preferredId?: string): WebAIProvider {
    if (preferredId && this.providers.has(preferredId)) {
      return this.providers.get(preferredId)!;
    }
    return this.routeByTaskType(taskType);
  }

  /**
   * Async health-gated selection.
   * Checks if preferred provider has an active page/session before using it.
   * Falls back gracefully to mock-provider rather than crashing.
   */
  async selectHealthyProvider(taskType: TaskType, preferredId?: string): Promise<WebAIProvider> {
    // Try preferred provider first
    if (preferredId && this.providers.has(preferredId)) {
      const provider = this.providers.get(preferredId)!;
      try {
        // Quick non-throwing health check
        const health = await Promise.race([
          provider.healthCheck(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
        ]);
        if (health && health.healthy) {
          return provider;
        }
      } catch { /* fall through to routing */ }
    }

    // Route by task type
    const routed = this.routeByTaskType(taskType);
    if (routed.id !== 'mock-provider') {
      return routed;
    }

    // Fall back to mock
    return this.getDefault();
  }

  private routeByTaskType(taskType: TaskType): WebAIProvider {
    switch (taskType) {
      case 'debug':
      case 'refactor':
        // DeepSeek excels at code reasoning tasks
        return this.providers.get('deepseek-web')
          || this.providers.get('chatgpt-web')
          || this.getDefault();

      case 'explain':
      case 'generate_tests':
        // ChatGPT and Gemini are best for explanations and test generation
        return this.providers.get('chatgpt-web')
          || this.providers.get('gemini-web')
          || this.getDefault();

      case 'security_review':
        // Claude is preferred for security analysis (longer, more careful reasoning)
        return this.providers.get('claude-web')
          || this.providers.get('chatgpt-web')
          || this.getDefault();

      case 'create_api':
        return this.providers.get('chatgpt-web')
          || this.providers.get('deepseek-web')
          || this.getDefault();

      default:
        return this.getDefault();
    }
  }

  private getDefault(): WebAIProvider {
    // Prefer mock-provider for guaranteed availability
    if (this.providers.has('mock-provider')) {
      return this.providers.get('mock-provider')!;
    }
    const first = Array.from(this.providers.values())[0];
    if (!first) {
      throw new Error('No AI providers registered in model router.');
    }
    return first;
  }
}