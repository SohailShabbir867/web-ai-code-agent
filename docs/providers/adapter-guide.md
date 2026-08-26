# Building a Custom WebAIProvider Adapter

This guide explains how to build a custom adapter for a new Web AI provider using Playwright.

## WebAIProvider Interface

Your adapter must implement the `WebAIProvider` interface from `packages/provider-sdk`:

```typescript
export interface WebAIProvider {
  name: string;
  init(page: Page): Promise<void>;
  isLoggedIn(page: Page): Promise<boolean>;
  sendPrompt(page: Page, prompt: string): Promise<void>;
  readResponseStream(page: Page, onChunk: (chunk: string) => void): Promise<string>;
  stopGeneration(page: Page): Promise<void>;
}
```

## ProviderSelectorConfig

Most web adapters rely on CSS selectors to interact with the DOM. You should define a `ProviderSelectorConfig`:

```typescript
export interface ProviderSelectorConfig {
  chatInputBox: string;
  submitButton: string;
  responseContainer: string;
  stopButton: string;
  loginIndicator: string;
}
```

## Example: Minimal Adapter Implementation

```typescript
import { WebAIProvider } from '@web-ai/provider-sdk';
import { Page } from 'playwright';

const MyProviderSelectors = {
  chatInputBox: 'textarea[data-id="prompt-input"]',
  submitButton: 'button[data-id="send-button"]',
  responseContainer: '.response-message-body',
  loginIndicator: '.user-profile-menu'
};

export class MyCustomProvider implements WebAIProvider {
  name = 'my-custom-provider';

  async init(page: Page): Promise<void> {
    await page.goto('https://my-custom-ai.com/chat');
  }

  async isLoggedIn(page: Page): Promise<boolean> {
    return (await page.$(MyProviderSelectors.loginIndicator)) !== null;
  }

  async sendPrompt(page: Page, prompt: string): Promise<void> {
    await page.fill(MyProviderSelectors.chatInputBox, prompt);
    await page.click(MyProviderSelectors.submitButton);
  }

  async readResponseStream(page: Page, onChunk: (chunk: string) => void): Promise<string> {
    // Polling DOM for new text
    let fullText = '';
    // Implementation of stream reading via DOM mutation observers or polling
    return fullText;
  }

  async stopGeneration(page: Page): Promise<void> {
    // ...
  }
}
```

## Selector Discovery Tips

1. **Use DevTools**: Open the target Web AI platform in Chrome, right-click the input box, and inspect.
2. **Resilience**: Prefer `data-testid` or `aria-label` over obfuscated utility classes (e.g., avoid `.tw-1xbf`).
3. **Shadow DOM**: Playwright penetrates shadow DOMs by default, but verify if the site uses complex nested iframes.

## Testing Your Adapter

Use `MockWebAIProvider` from `packages/provider-sdk` as a reference. Write Playwright tests targeting a local mock server before running against production to prevent rate limiting.

## Registration

Register your new adapter in `packages/providers/src/registry.ts`:

```typescript
import { MyCustomProvider } from './my-custom-provider';

providerRegistry.register(new MyCustomProvider());
```
