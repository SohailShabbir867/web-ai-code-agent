import type {
  ProviderCapabilities,
} from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * Claude Web Adapter — Playwright-based browser automation for claude.ai.
 */
export class ClaudeAdapter extends BaseWebAIAdapter {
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
}
