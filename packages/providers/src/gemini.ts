import type { WebAIProvider, ProviderCapabilities, ProviderHealth, ProviderPrompt, ProviderResponse } from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

export class GeminiAdapter implements WebAIProvider {
  readonly id = 'gemini-web';
  readonly name = 'Gemini Web Adapter';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: true,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: true,
  };

  readonly selectors: ProviderSelectorConfig = {
    inputSelector: '.ql-editor, rich-textarea p',
    submitButtonSelector: 'button[aria-label*="Send message"], button.send-button',
    generatingIndicatorSelector: '.sparkle-animating, [aria-label="Stop response"]',
    responseContainerSelector: 'model-response, .model-response-text',
    lastMessageSelector: 'model-response:last-of-type',
  };

  async initialize(): Promise<void> {}
  async healthCheck(): Promise<ProviderHealth> {
    return { healthy: true, authenticated: true, latencyMs: 30 };
  }
  async openSession(): Promise<void> {}
  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}
  async waitForCompletion(_timeoutMs?: number): Promise<void> {}
  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'Gemini Web response placeholder',
      durationMs: 400,
      finished: true,
    };
  }
  async closeSession(): Promise<void> {}
}
