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

/**
 * ChatGPT Web Adapter — Playwright-based browser automation for chatgpt.com.
 *
 * This adapter uses CSS selectors to interact with ChatGPT's web UI through a
 * Playwright-managed browser session. The `selectors` configuration defines
 * fallback chains for input fields, submit buttons, streaming indicators, and
 * response containers to handle ChatGPT's frequently updated DOM structure.
 *
 * **Status**: Selector configuration complete. Playwright browser integration
 * requires wiring `BrowserManager` from `apps/browser-worker`.
 *
 * @see docs/providers/adapter-guide.md for implementation instructions
 */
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

  /** @todo Wire BrowserManager Playwright page instance for real initialization */
  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: false,
      latencyMs: 0,
      message: 'ChatGPT adapter loaded (Playwright session not connected — use BrowserManager to connect)',
      lastChecked: Date.now(),
    };
  }

  /** @todo Navigate to baseUrl and detect login state via Playwright */
  async openSession(): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ChatGPTAdapter.openSession() requires a Playwright browser page from BrowserManager. See docs/providers/adapter-guide.md');
  }

  /** @todo Type prompt into input selector and click submit via Playwright */
  async sendPrompt(_prompt: ProviderPrompt): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ChatGPTAdapter.sendPrompt() requires a Playwright browser page from BrowserManager. See docs/providers/adapter-guide.md');
  }

  /** @todo Poll generatingIndicatorSelectors until generation completes */
  async waitForCompletion(_timeoutMs = 60000): Promise<void> {
    throw new Error('NOT_IMPLEMENTED: ChatGPTAdapter.waitForCompletion() requires a Playwright browser page from BrowserManager. See docs/providers/adapter-guide.md');
  }

  /** @todo Extract text from responseContainerSelectors via Playwright */
  async extractResponse(): Promise<ProviderResponse> {
    throw new Error('NOT_IMPLEMENTED: ChatGPTAdapter.extractResponse() requires a Playwright browser page from BrowserManager. See docs/providers/adapter-guide.md');
  }

  async closeSession(): Promise<void> {}
}
