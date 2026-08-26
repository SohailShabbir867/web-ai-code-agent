import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * Claude Web Adapter — Playwright-based browser automation for claude.ai.
 *
 * Selector notes (2025):
 * - Input: ProseMirror contenteditable div; placeholder "Message Claude..."
 * - Submit: button with aria-label "Send Message"
 * - Generating: Stop Response button visible while Claude is replying
 * - Response: .font-claude-message contains each response turn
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
    baseUrl: 'https://claude.ai/new',
    loginUrl: 'https://claude.ai/login',
    inputSelectors: [
      'div[contenteditable="true"].ProseMirror',
      'div[contenteditable="true"][placeholder*="Claude"]',
      'div[contenteditable="true"][data-placeholder*="Claude"]',
      'fieldset div[contenteditable="true"]',
      'div[role="textbox"]',
      '[placeholder*="Message Claude"]',
    ],
    submitButtonSelectors: [
      'button[aria-label="Send Message"]',
      'button[aria-label="Send prompt"]',
      'button[data-testid="send-button"]',
      'button[type="submit"]',
    ],
    generatingIndicatorSelectors: [
      'button[aria-label="Stop Response"]',
      'button[aria-label="Stop generating"]',
      '[data-is-streaming="true"]',
      '.streaming-indicator',
    ],
    responseContainerSelectors: [
      '.font-claude-message',
      '[data-is-streaming]',
      '[class*="claude-message"]',
    ],
    lastMessageSelectors: [
      '.font-claude-message',
      'div.grid .font-claude-message',
    ],
  };
}