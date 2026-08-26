import type {
  ProviderCapabilities,
} from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * DeepSeek Web Adapter — Playwright-based browser automation for chat.deepseek.com.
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
}
