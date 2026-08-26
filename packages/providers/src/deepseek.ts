import type { WebAIProvider, ProviderCapabilities, ProviderHealth, ProviderPrompt, ProviderResponse } from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

export class DeepSeekAdapter implements WebAIProvider {
  readonly id = 'deepseek-web';
  readonly name = 'DeepSeek Web Adapter';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: false,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: false,
  };

  readonly selectors: ProviderSelectorConfig = {
    inputSelector: 'textarea[placeholder*="DeepSeek"], textarea#chat-input',
    submitButtonSelector: 'div[role="button"][aria-label="Send"], button.send-btn',
    generatingIndicatorSelector: '.ds-loading, button[aria-label="Stop"]',
    responseContainerSelector: '.ds-markdown--assistant',
    lastMessageSelector: '.ds-markdown--assistant:last-of-type',
  };

  async initialize(): Promise<void> {}
  async healthCheck(): Promise<ProviderHealth> {
    return { healthy: true, authenticated: true, latencyMs: 25 };
  }
  async openSession(): Promise<void> {}
  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}
  async waitForCompletion(_timeoutMs?: number): Promise<void> {}
  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'DeepSeek Web response placeholder',
      durationMs: 450,
      finished: true,
    };
  }
  async closeSession(): Promise<void> {}
}
