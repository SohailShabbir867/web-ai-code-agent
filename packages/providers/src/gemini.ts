import type {
  ProviderCapabilities,
} from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * Gemini Web Adapter — Playwright-based browser automation for gemini.google.com.
 */
export class GeminiAdapter extends BaseWebAIAdapter {
  readonly id = 'gemini-web';
  readonly name = 'Gemini Web Adapter';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: true,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: true,
  };

  readonly selectors: ProviderSelectorConfig = {
    baseUrl: 'https://gemini.google.com/app',
    loginUrl: 'https://accounts.google.com/ServiceLogin',
    inputSelectors: [
      '.ql-editor',
      'rich-textarea p',
      'div[contenteditable="true"]',
      'textarea[aria-label*="prompt"]',
    ],
    submitButtonSelectors: [
      'button[aria-label*="Send message"]',
      'button.send-button',
      'button.mat-mdc-button-base:has(mat-icon)',
      'div[role="button"][aria-label*="Send"]',
    ],
    generatingIndicatorSelectors: [
      '.sparkle-animating',
      '[aria-label="Stop response"]',
      'button:has(span:has-text("Stop"))',
      '.loading-dots',
    ],
    responseContainerSelectors: [
      'model-response',
      '.model-response-text',
      'div.response-container',
      'message-content',
    ],
    lastMessageSelectors: [
      'model-response:last-of-type',
      '.model-response-text:last-of-type',
    ],
  };
}
