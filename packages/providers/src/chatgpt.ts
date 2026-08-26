import type {
  ProviderCapabilities,
} from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * ChatGPT Web Adapter — Playwright-based browser automation for chatgpt.com.
 *
 * Automates ChatGPT web UI via Playwright browser session.
 */
export class ChatGPTAdapter extends BaseWebAIAdapter {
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
    baseUrl: 'https://chatgpt.com',
    loginUrl: 'https://chatgpt.com/auth/login',
    inputSelectors: [
      '#prompt-textarea',
      'div[contenteditable="true"]#prompt-textarea',
      'textarea[placeholder*="Message"]',
      'textarea[data-id="root"]',
    ],
    submitButtonSelectors: [
      'button[data-testid="send-button"]',
      'button[aria-label="Send prompt"]',
      'button[aria-label="Send message"]',
      'button:has(svg[data-icon="arrow-up"])',
    ],
    generatingIndicatorSelectors: [
      'button[aria-label="Stop generating"]',
      'button[aria-label="Stop streaming"]',
      'button[data-testid="stop-button"]',
      '.result-streaming',
    ],
    responseContainerSelectors: [
      '[data-message-author-role="assistant"]',
      'div[data-testid*="conversation-turn-"] [data-message-author-role="assistant"]',
      '.markdown.prose',
    ],
    lastMessageSelectors: [
      '[data-message-author-role="assistant"]:last-of-type',
      'div[data-testid*="conversation-turn-"]:last-of-type [data-message-author-role="assistant"]',
    ],
  };
}
