import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

/**
 * Claude Web Adapter — Playwright-based browser automation for claude.ai.
 * @see docs/providers/adapter-guide.md for implementation instructions
 */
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
    baseUrl: 'https://claude.ai/chats',
    loginUrl: 'https://claude.ai/login',
    inputSelectors: [
      'div[contenteditable="true"].ProseMirror',
      'fieldset div[contenteditable="true"]',
      'div[role="textbox"]',
    ],
    submitButtonSelectors: [
      'button[aria-label="Send Message"]',
      'button[aria-label="Send prompt"]',
      'button:has(svg[viewBox*="0 0 24 24"])',
    ],
    generatingIndicatorSelectors: [
      'button[aria-label="Stop Response"]',
      'button[aria-label="Stop generating"]',
      '.font-claude-message[data-is-streaming="true"]',
    ],
    responseContainerSelectors: [
      '.font-claude-message',
      'div[data-is-streaming]',
      '.prose.font-user-message',
    ],
    lastMessageSelectors: [
      '.font-claude-message:last-of-type',
      'div.grid:last-of-type .font-claude-message',
    ],
  };

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: false,
      latencyMs: 0,
      message: 'Claude adapter loaded (Playwright session not connected)',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ClaudeAdapter.openSession() requires a Playwright browser page from BrowserManager.');
  }

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ClaudeAdapter.sendPrompt() requires a Playwright browser page from BrowserManager.');
  }

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ClaudeAdapter.waitForCompletion() requires a Playwright browser page from BrowserManager.');
  }

  async extractResponse(): Promise<ProviderResponse> {
    throw new Error('NOT_IMPLEMENTED: ClaudeAdapter.extractResponse() requires a Playwright browser page from BrowserManager.');
  }

  async closeSession(): Promise<void> {}
}
