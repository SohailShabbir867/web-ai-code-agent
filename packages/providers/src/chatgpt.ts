import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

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
      'div#prompt-textarea',
      '#prompt-textarea.ProseMirror',
      'div.ProseMirror',
      '#prompt-textarea:not(.wcDTda_fallbackTextarea)',
      'div[contenteditable="true"]',
      'div[role="textbox"]',
      'textarea:not(.wcDTda_fallbackTextarea)',
    ],
    submitButtonSelectors: [
      'button[data-testid="send-button"]',
      'button#composer-submit-button',
      'button[data-testid="composer-submit-button"]',
      'button[aria-label="Send prompt"]',
      'button[aria-label="Send message"]',
      'button[aria-label*="Send"]',
      'button[aria-label*="send"]',
    ],
    generatingIndicatorSelectors: [
      'button[data-testid="stop-button"]',
      'button[aria-label="Stop generating"]',
      'button[aria-label="Stop streaming"]',
      'button[aria-label*="Stop"]',
      'button[aria-label*="stop"]',
      '[data-testid="stop-generating-button"]',
      '.result-streaming',
    ],
    responseContainerSelectors: [
      '[role="assistant"]',
      'div.text-message[role="assistant"]',
      'div.text-message',
      '.markdown.prose',
      '.markdown',
      '[data-message-author-role="assistant"]',
      'article[data-testid*="conversation-turn-"]',
    ],
    lastMessageSelectors: [
      '[role="assistant"] .markdown',
      '[role="assistant"]',
      'div.text-message .markdown',
      'div.text-message',
      '.markdown.prose',
      '[data-message-author-role="assistant"]',
    ],
  };
}