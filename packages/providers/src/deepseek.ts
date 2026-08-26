import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * DeepSeek Web Adapter — Playwright-based browser automation for chat.deepseek.com.
 *
 * Selector notes (2025):
 * - Input: id="chat-input" textarea (standard textarea, not contenteditable)
 * - Submit: div[role="button"] with send icon
 * - Generating: loading spinner or stop button
 * - NOTE: Removed :has-text() CSS pseudo-class — invalid in page. context.
 *   Use plain selectors only; hasText filtering is done via Playwright locator API.
 */
export class DeepSeekAdapter extends BaseWebAIAdapter {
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
      'textarea#chat-input',
      'textarea[placeholder*="DeepSeek"]',
      'textarea[placeholder*="Send"]',
      'textarea[placeholder*="message"]',
      'div[contenteditable="true"]#chat-input',
    ],
    submitButtonSelectors: [
      'div[role="button"][aria-label="Send"]',
      'button[aria-label="Send"]',
      'button.send-btn',
      'div.ds-icon-button[type="button"]',
    ],
    generatingIndicatorSelectors: [
      '.ds-loading',
      'button[aria-label="Stop"]',
      '.ds-icon-stop',
      '[class*="loading"]',
      'circle[class*="loading"]',
    ],
    responseContainerSelectors: [
      '.ds-markdown--assistant',
      '.ds-markdown',
      '[class*="message-assistant"]',
    ],
    lastMessageSelectors: [
      '.ds-markdown--assistant',
      '.ds-markdown',
    ],
  };
}