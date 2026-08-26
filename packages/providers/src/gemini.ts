import type { ProviderCapabilities } from '@web-ai-code-agent/provider-sdk';
import { BaseWebAIAdapter, type ProviderSelectorConfig } from './base-adapter.js';

/**
 * Gemini Web Adapter — Playwright-based browser automation for gemini.google.com.
 *
 * Selector notes (2025):
 * - Input: rich-textarea uses Quill editor (.ql-editor), also has p[contenteditable]
 * - Submit: button[aria-label*="Send message"] — locale-aware
 * - Generating: sparkle animation or Stop response button
 * - Response: model-response custom element wraps each AI turn
 * - NOTE: Removed :has-text() from CSS — not valid in CSS selector context.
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
      'rich-textarea .ql-editor',
      '.ql-editor[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'textarea[aria-label*="prompt"]',
      'textarea[aria-label*="message"]',
      'rich-textarea p[contenteditable]',
    ],
    submitButtonSelectors: [
      'button[aria-label="Send message"]',
      'button[aria-label*="Send"]',
      'button.send-button',
      'button[data-test-id="send-button"]',
      'mat-icon-button[aria-label*="Send"]',
    ],
    generatingIndicatorSelectors: [
      '.sparkle-animating',
      '[aria-label="Stop response"]',
      'button[aria-label="Stop response"]',
      '.loading-dots',
      '[class*="generating"]',
    ],
    responseContainerSelectors: [
      'model-response',
      '.model-response-text',
      'message-content[role="region"]',
      'div.response-container',
    ],
    lastMessageSelectors: [
      'model-response',
      '.model-response-text',
    ],
  };
}