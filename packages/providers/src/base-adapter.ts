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

export abstract class BaseWebAIAdapter implements WebAIProvider {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly capabilities: ProviderCapabilities;
  abstract readonly selectors: ProviderSelectorConfig;

  protected page: any = null;
  protected lastPrompt: ProviderPrompt | null = null;

  setPage(page: any): void {
    this.page = page;
  }

  getPage(): any {
    return this.page;
  }

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    if (!this.page) {
      return {
        healthy: true,
        authenticated: false,
        latencyMs: 0,
        message: `${this.name} loaded (Session not connected — run 'login ${this.id}' to connect)`,
        lastChecked: Date.now(),
      };
    }

    try {
      let isAuthenticated = false;
      for (const sel of this.selectors.inputSelectors) {
        const el = await this.page.$(sel);
        if (el) {
          isAuthenticated = true;
          break;
        }
      }

      return {
        healthy: true,
        authenticated: isAuthenticated,
        latencyMs: 15,
        message: isAuthenticated
          ? `${this.name} active and authenticated`
          : `${this.name} page loaded but login required`,
        lastChecked: Date.now(),
      };
    } catch (err: any) {
      return {
        healthy: false,
        authenticated: false,
        latencyMs: 0,
        message: `Health check error: ${err.message}`,
        lastChecked: Date.now(),
      };
    }
  }

  async openSession(): Promise<void> {
    if (!this.page) {
      throw new Error(
        `[${this.id}] No active browser page found. Please connect your session first by typing 'login ${this.id}' in the CLI.`,
      );
    }
    await this.page.goto(this.selectors.baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }

  async sendPrompt(prompt: ProviderPrompt): Promise<void> {
    if (!this.page) {
      throw new Error(
        `[${this.id}] No active browser page found. Please connect your session first by typing 'login ${this.id}' in the CLI.`,
      );
    }

    this.lastPrompt = prompt;

    let fullPromptText = prompt.userPrompt;
    if (prompt.contextSnippets && prompt.contextSnippets.length > 0) {
      const snippets = prompt.contextSnippets
        .map((s) => `\n### File: ${s.filePath}\n\`\`\`\n${s.content}\n\`\`\``)
        .join('\n');
      fullPromptText = `${prompt.userPrompt}\n\n## Context Files:${snippets}`;
    }

    // 1. Locate chat input element
    let inputEl: any = null;
    for (const sel of this.selectors.inputSelectors) {
      try {
        const el = await this.page.$(sel);
        if (el && (await el.isVisible())) {
          inputEl = el;
          break;
        }
      } catch {}
    }

    // Generic fallback selectors for modern Web AI chatboxes
    if (!inputEl) {
      const fallbackSelectors = [
        '#prompt-textarea',
        'div[contenteditable="true"]#prompt-textarea',
        'div[contenteditable="true"]',
        'div[role="textbox"]',
        'textarea',
        '.ProseMirror',
        '.ql-editor',
      ];
      for (const sel of fallbackSelectors) {
        try {
          const el = await this.page.$(sel);
          if (el && (await el.isVisible())) {
            inputEl = el;
            break;
          }
        } catch {}
      }
    }

    if (!inputEl) {
      throw new Error(
        `[${this.id}] Could not find chat input box. Please verify you are logged in at ${this.selectors.baseUrl}`,
      );
    }

    // 2. Focus and fill input using keyboard insertion (handles React / Lexical / ProseMirror / Slate / Textareas)
    await inputEl.click();
    await new Promise((r) => setTimeout(r, 200));

    try {
      const isContentEditable = await inputEl.evaluate((el: HTMLElement) => el.isContentEditable);
      const tagName = await inputEl.evaluate((el: HTMLElement) => el.tagName.toLowerCase());

      if (tagName === 'textarea' || tagName === 'input') {
        await inputEl.fill(fullPromptText);
      } else if (isContentEditable) {
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.press('Backspace');
        await this.page.keyboard.insertText(fullPromptText);
      } else {
        await inputEl.fill(fullPromptText);
      }
    } catch {
      await this.page.keyboard.insertText(fullPromptText);
    }

    // Wait for React state debouncing & send button activation
    await new Promise((r) => setTimeout(r, 600));

    // 3. Locate and click submit button
    let submitClicked = false;
    for (const sel of this.selectors.submitButtonSelectors) {
      try {
        const btn = await this.page.$(sel);
        if (btn && (await btn.isVisible())) {
          const isDisabled = await btn.evaluate((b: any) => b.disabled || b.getAttribute('aria-disabled') === 'true');
          if (!isDisabled) {
            await btn.click();
            submitClicked = true;
            break;
          }
        }
      } catch {}
    }

    if (!submitClicked) {
      await this.page.keyboard.press('Enter');
    }
  }

  async waitForCompletion(timeoutMs = 120000): Promise<void> {
    if (!this.page) return;

    const start = Date.now();
    await new Promise((r) => setTimeout(r, 1500));

    while (Date.now() - start < timeoutMs) {
      let isGenerating = false;
      for (const sel of this.selectors.generatingIndicatorSelectors) {
        try {
          const el = await this.page.$(sel);
          if (el && (await el.isVisible())) {
            isGenerating = true;
            break;
          }
        } catch {}
      }

      if (!isGenerating) {
        await new Promise((r) => setTimeout(r, 1000));
        let recheck = false;
        for (const sel of this.selectors.generatingIndicatorSelectors) {
          try {
            const el = await this.page.$(sel);
            if (el && (await el.isVisible())) {
              recheck = true;
              break;
            }
          } catch {}
        }
        if (!recheck) {
          return;
        }
      }

      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  async extractResponse(): Promise<ProviderResponse> {
    if (!this.page) {
      throw new Error(`[${this.id}] No active browser page found.`);
    }

    let responseText = '';
    for (const sel of this.selectors.lastMessageSelectors) {
      try {
        const el = await this.page.$(sel);
        if (el) {
          responseText = await el.innerText();
          if (responseText && responseText.trim().length > 0) {
            break;
          }
        }
      } catch {}
    }

    if (!responseText) {
      for (const sel of this.selectors.responseContainerSelectors) {
        try {
          const els = await this.page.$$(sel);
          if (els.length > 0) {
            const lastEl = els[els.length - 1];
            responseText = await lastEl.innerText();
            if (responseText && responseText.trim().length > 0) {
              break;
            }
          }
        } catch {}
      }
    }

    return {
      providerId: this.id,
      rawText: responseText || 'No response extracted from Web AI page.',
      durationMs: 1000,
      finished: true,
      tokenEstimate: Math.round((responseText || '').length / 4),
      modelUsed: this.id,
    };
  }

  async closeSession(): Promise<void> {
    this.page = null;
  }
}
