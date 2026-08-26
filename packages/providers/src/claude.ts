import type { WebAIProvider, ProviderCapabilities, ProviderHealth, ProviderPrompt, ProviderResponse } from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

export class ClaudeAdapter implements WebAIProvider {
  readonly id = 'claude-web';
  readonly name = 'Claude Web Adapter';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: true,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: true,
  };

  readonly selectors: ProviderSelectorConfig = {
    inputSelector: 'div[contenteditable="true"].ProseMirror, fieldset textarea',
    submitButtonSelector: 'button[aria-label="Send Message"]',
    generatingIndicatorSelector: 'button[aria-label="Stop Response"]',
    responseContainerSelector: '.font-claude-message, [data-is-streaming]',
    lastMessageSelector: '.font-claude-message:last-of-type',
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
      rawText: 'Claude Web response placeholder',
      durationMs: 500,
      finished: true,
    };
  }
  async closeSession(): Promise<void> {}
}
