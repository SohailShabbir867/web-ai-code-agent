import type { TaskType } from '@web-ai-code-agent/shared';
import type { WebAIProvider } from '@web-ai-code-agent/provider-sdk';

export class ModelRouter {
  constructor(private providers: Map<string, WebAIProvider>) {}

  selectProvider(taskType: TaskType, preferredId?: string): WebAIProvider {
    if (preferredId && this.providers.has(preferredId)) {
      return this.providers.get(preferredId)!;
    }

    // Deterministic selection based on task type
    switch (taskType) {
      case 'debug':
      case 'refactor':
        return this.providers.get('deepseek-web') || this.providers.get('chatgpt-web') || this.getDefault();
      case 'explain':
      case 'generate_tests':
        return this.providers.get('chatgpt-web') || this.providers.get('gemini-web') || this.getDefault();
      default:
        return this.getDefault();
    }
  }

  private getDefault(): WebAIProvider {
    const first = Array.from(this.providers.values())[0];
    if (!first) {
      throw new Error('No AI providers registered in model router.');
    }
    return first;
  }
}
