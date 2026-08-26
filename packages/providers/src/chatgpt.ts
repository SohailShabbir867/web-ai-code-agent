import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * ChatGPT Web Adapter — Playwright-based browser automation for chatgpt.com.
 *
 * Updated with 2025/2026 UI selectors:
 * - Input: #prompt-textarea (Lexical contenteditable div), role="textbox", p[data-placeholder]
 * - Submit: button[data-testid="send-button"], button[data-testid="composer-submit-button"], button[aria-label*="Send"]
 * - Generating: button[data-testid="stop-button"], button[aria-label*="Stop"], [data-testid="stop-generating-button"]
 * - Response: [data-message-author-role="assistant"], article[data-testid*="conversation-turn-"]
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
      'div#prompt-textarea',
      'div[contenteditable="true"]#prompt-textarea',
      'div[contenteditable="true"][data-virtualkeyboard-attached]',
      'div[contenteditable="true"]',
      'div[role="textbox"]',
      'p[data-placeholder]',
      'textarea#prompt-textarea',
      'textarea',
    ],
    submitButtonSelectors: [
      'button[data-testid="send-button"]',
      'button[data-testid="composer-submit-button"]',
      'button[aria-label="Send prompt"]',
      'button[aria-label="Send message"]',
      'button[aria-label="Send Message"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
      'button[data-testid*="send"]',
    ],
    generatingIndicatorSelectors: [
      'button[data-testid="stop-button"]',
      'button[aria-label="Stop generating"]',
      'button[aria-label="Stop streaming"]',
      'button[aria-label*="Stop"]',
      'button[aria-label*="stop"]',
      '[data-testid="stop-generating-button"]',
      '[data-testid*="stop"]',
      '.result-streaming',
    ],
    responseContainerSelectors: [
      '[data-message-author-role="assistant"]',
      'article [data-message-author-role="assistant"]',
      'div[data-message-author-role="assistant"]',
      '.markdown.prose',
      '.prose',
    ],
    lastMessageSelectors: [
      '[data-message-author-role="assistant"]',
      'article[data-testid*="conversation-turn-"] [data-message-author-role="assistant"]',
      'article:has([data-message-author-role="assistant"])',
    ],
  };
}