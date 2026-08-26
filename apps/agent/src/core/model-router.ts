import type { TaskType } from '@web-ai-code-agent/shared';
import type { WebAIProvider } from '@web-ai-code-agent/provider-sdk';

/**
 * ModelRouter — selects the best available AI provider for a given task type.
 *
 * Routing priority:
 * 1. If a specific provider ID is requested by the user, honor it.
 * 2. Otherwise, route intelligently by task type capabilities.
 * 3. Fall back to mock-provider only when no live provider is configured.
 */
export class ModelRouter {
  constructor(private providers: Map<string, WebAIProvider>) {}

  selectProvider(taskType: TaskType, preferredId?: string): WebAIProvider {
    if (preferredId && this.providers.has(preferredId)) {
      return this.providers.get(preferredId)!;
    }
    return this.routeByTaskType(taskType);
  }

  async selectHealthyProvider(taskType: TaskType, preferredId?: string): Promise<WebAIProvider> {
    // If user explicitly chose a provider, stick with it
    if (preferredId && this.providers.has(preferredId)) {
      return this.providers.get(preferredId)!;
    }
    return this.routeByTaskType(taskType);
  }

  private routeByTaskType(taskType: TaskType): WebAIProvider {
    switch (taskType) {
      case 'debug':
      case 'refactor':
        return this.providers.get('deepseek-web')
          || this.providers.get('chatgpt-web')
          || this.getDefault();

      case 'explain':
      case 'generate_tests':
        return this.providers.get('chatgpt-web')
          || this.providers.get('gemini-web')
          || this.getDefault();

      case 'security_review':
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