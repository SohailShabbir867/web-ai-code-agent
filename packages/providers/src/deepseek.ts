import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

/**
 * DeepSeek Web Adapter — Playwright-based browser automation for chat.deepseek.com.
 * @see docs/providers/adapter-guide.md for implementation instructions
 */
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
    baseUrl: 'https://chat.deepseek.com',
    loginUrl: 'https://chat.deepseek.com/sign_in',
    inputSelectors: [
      'textarea[placeholder*="DeepSeek"]',
      'textarea#chat-input',
      'div[contenteditable="true"]#chat-input',
      'textarea.chat-input',
    ],
    submitButtonSelectors: [
      'div[role="button"][aria-label="Send"]',
      'button.send-btn',
      'div.ds-icon-button:has(svg)',
      'button[aria-label="Send"]',
    ],
    generatingIndicatorSelectors: [
      '.ds-loading',
      'button[aria-label="Stop"]',
      '.ds-button:has-text("Stop")',
      '.ds-icon-stop',
    ],
    responseContainerSelectors: [
      '.ds-markdown--assistant',
      '.ds-markdown',
      'div[data-testid*="message-assistant"]',
    ],
    lastMessageSelectors: [
      '.ds-markdown--assistant:last-of-type',
      '.ds-markdown:last-of-type',
    ],
  };

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: false,
      latencyMs: 0,
      message: 'DeepSeek adapter loaded (Playwright session not connected)',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: DeepSeekAdapter.openSession() requires a Playwright browser page from BrowserManager.');
  }

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: DeepSeekAdapter.sendPrompt() requires a Playwright browser page from BrowserManager.');
  }

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: DeepSeekAdapter.waitForCompletion() requires a Playwright browser page from BrowserManager.');
  }

  async extractResponse(): Promise<ProviderResponse> {
    throw new Error('NOT_IMPLEMENTED: DeepSeekAdapter.extractResponse() requires a Playwright browser page from BrowserManager.');
  }

  async closeSession(): Promise<void> {}
}
