import type { WebAIProvider, ProviderCapabilities, ProviderHealth, ProviderPrompt, ProviderResponse } from '@web-ai-code-agent/provider-sdk';

export interface ProviderSelectorConfig {
  inputSelector: string;
  submitButtonSelector: string;
  generatingIndicatorSelector: string;
  responseContainerSelector: string;
  lastMessageSelector: string;
}

export class ChatGPTAdapter implements WebAIProvider {
  readonly id = 'chatgpt-web';
  readonly name = 'ChatGPT Web Adapter';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: true,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: true,
  };

  readonly selectors: ProviderSelectorConfig = {
    inputSelector: '#prompt-textarea, textarea[placeholder*="Message"]',
    submitButtonSelector: 'button[data-testid="send-button"], button[aria-label="Send prompt"]',
    generatingIndicatorSelector: 'button[aria-label="Stop generating"], .result-streaming',
    responseContainerSelector: '[data-message-author-role="assistant"]',
    lastMessageSelector: '[data-message-author-role="assistant"]:last-of-type',
  };

  async initialize(): Promise<void> {}
  async healthCheck(): Promise<ProviderHealth> {
    return { healthy: true, authenticated: true, latencyMs: 20 };
  }
  async openSession(): Promise<void> {}
  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}
  async waitForCompletion(_timeoutMs?: number): Promise<void> {}
  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'ChatGPT Web response placeholder',
      durationMs: 500,
      finished: true,
    };
  }
  async closeSession(): Promise<void> {}
}
