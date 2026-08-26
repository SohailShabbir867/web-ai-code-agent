import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';
import type { ProviderSelectorConfig } from './chatgpt.js';

export class DeepSeekAdapter implements WebAIProvider {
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

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: true,
      latencyMs: 25,
      message: 'DeepSeek Web session ready',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {}

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {}

  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'DeepSeek Web response placeholder',
      durationMs: 450,
      finished: true,
      tokenEstimate: 90,
      modelUsed: 'deepseek-chat',
    };
  }

  async closeSession(): Promise<void> {}
}
