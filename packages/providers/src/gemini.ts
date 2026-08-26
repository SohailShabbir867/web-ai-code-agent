import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

/**
 * Gemini Web Adapter — Playwright-based browser automation for gemini.google.com.
 * @see docs/providers/adapter-guide.md for implementation instructions
 */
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
      authenticated: false,
      latencyMs: 0,
      message: 'Gemini adapter loaded (Playwright session not connected)',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: GeminiAdapter.openSession() requires a Playwright browser page from BrowserManager.');
  }

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: GeminiAdapter.sendPrompt() requires a Playwright browser page from BrowserManager.');
  }

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: GeminiAdapter.waitForCompletion() requires a Playwright browser page from BrowserManager.');
  }

  async extractResponse(): Promise<ProviderResponse> {
    throw new Error('NOT_IMPLEMENTED: GeminiAdapter.extractResponse() requires a Playwright browser page from BrowserManager.');
  }

  async closeSession(): Promise<void> {}
}
