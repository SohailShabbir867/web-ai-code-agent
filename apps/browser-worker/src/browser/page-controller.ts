import type { ProviderSelectorConfig } from '@web-ai-code-agent/providers';

export class PageController {
  constructor(private selectors: ProviderSelectorConfig) {}

  async navigateTo(url: string): Promise<void> {
    console.log(`[PageController] Navigating to: ${url}`);
  }

  async submitPrompt(text: string): Promise<void> {
    console.log(`[PageController] Entering prompt using input selector: ${this.selectors.inputSelector}`);
    console.log(`[PageController] Submitting using button selector: ${this.selectors.submitButtonSelector}`);
  }

  async extractResponseText(): Promise<string> {
    console.log(`[PageController] Extracting text from response container: ${this.selectors.responseContainerSelector}`);
    return 'Sample extracted model response';
  }
}
