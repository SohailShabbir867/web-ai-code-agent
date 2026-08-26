import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * ChatGPT Web Adapter — Playwright-based browser automation for chatgpt.com.
 *
 * Selector notes (2025):
 * - Input: #prompt-textarea is a Lexical contenteditable div
 * - Submit: button[data-testid="send-button"] is the most stable selector
 * - Generating: Stop button appears while streaming
 * - Response: data-message-author-role="assistant" wraps each AI turn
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
      'div[contenteditable="true"][data-virtualkeyboard-attached]',
      'textarea[placeholder*="Message"]',
      '[role="textbox"]',
    ],
    submitButtonSelectors: [
      'button[data-testid="send-button"]',
      'button[aria-label="Send prompt"]',
      'button[aria-label="Send message"]',
      'button[aria-label="Send Message"]',
      '[data-testid="composer-submit-button"]',
    ],
    generatingIndicatorSelectors: [
      'button[data-testid="stop-button"]',
      'button[aria-label="Stop generating"]',
      'button[aria-label="Stop streaming"]',
      '[data-testid="stop-generating-button"]',
      '.result-streaming',
    ],
    responseContainerSelectors: [
      '[data-message-author-role="assistant"]',
      'div[data-testid*="conversation-turn-"] [data-message-author-role="assistant"]',
      '.markdown.prose',
      '.prose',
    ],
    lastMessageSelectors: [
      '[data-message-author-role="assistant"]',
      'article[data-testid*="conversation-turn-"] [data-message-author-role="assistant"]',
    ],
  };
}