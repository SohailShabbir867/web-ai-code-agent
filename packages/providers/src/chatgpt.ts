import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from '@web-ai-code-agent/provider-sdk';

export interface ProviderSelectorConfig {
  baseUrl: string;
  loginUrl: string;
  inputSelectors: string[];
  submitButtonSelectors: string[];
  generatingIndicatorSelectors: string[];
  responseContainerSelectors: string[];
  lastMessageSelectors: string[];
}

export class ChatGPTAdapter implements WebAIProvider {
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
      'textarea[placeholder*="Message"]',
      'textarea[data-id="root"]',
    ],
    submitButtonSelectors: [
      'button[data-testid="send-button"]',
      'button[aria-label="Send prompt"]',
      'button[aria-label="Send message"]',
      'button:has(svg[data-icon="arrow-up"])',
    ],
    generatingIndicatorSelectors: [
      'button[aria-label="Stop generating"]',
      'button[aria-label="Stop streaming"]',
      'button[data-testid="stop-button"]',
      '.result-streaming',
    ],
    responseContainerSelectors: [
      '[data-message-author-role="assistant"]',
      'div[data-testid*="conversation-turn-"] [data-message-author-role="assistant"]',
      '.markdown.prose',
    ],
    lastMessageSelectors: [
      '[data-message-author-role="assistant"]:last-of-type',
      'div[data-testid*="conversation-turn-"]:last-of-type [data-message-author-role="assistant"]',
    ],
  };

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: true,
      latencyMs: 20,
      message: 'ChatGPT Web session ready',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {}

  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {}

  async waitForCompletion(_timeoutMs = 60000): Promise<void> {}

  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: 'ChatGPT Web response placeholder',
      durationMs: 500,
      finished: true,
      tokenEstimate: 75,
      modelUsed: 'gpt-4o',
    };
  }

  async closeSession(): Promise<void> {}
}
