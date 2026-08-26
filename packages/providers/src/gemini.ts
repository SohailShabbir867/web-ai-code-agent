import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';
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
    baseUrl: 'https://gemini.google.com/app',
    loginUrl: 'https://accounts.google.com/ServiceLogin',
    inputSelectors: [
      '.ql-editor',
      'rich-textarea p',
      'div[contenteditable="true"]',
      'textarea[aria-label*="prompt"]',
    ],
    submitButtonSelectors: [
      'button[aria-label*="Send message"]',
      'button.send-button',
      'button.mat-mdc-button-base:has(mat-icon)',
      'div[role="button"][aria-label*="Send"]',
    ],
    generatingIndicatorSelectors: [
      '.sparkle-animating',
      '[aria-label="Stop response"]',
      'button:has(span:has-text("Stop"))',
      '.loading-dots',
    ],
    responseContainerSelectors: [
      'model-response',
      '.model-response-text',
      'div.response-container',
      'message-content',
    ],
    lastMessageSelectors: [
      'model-response:last-of-type',
      '.model-response-text:last-of-type',
    ],
  };

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: true,
      latencyMs: 30,
      message: 'Gemini Web session ready',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {}

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {}

  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'Gemini Web response placeholder',
      durationMs: 400,
      finished: true,
      tokenEstimate: 70,
      modelUsed: 'gemini-1.5-pro',
    };
  }

  async closeSession(): Promise<void> {}
}
