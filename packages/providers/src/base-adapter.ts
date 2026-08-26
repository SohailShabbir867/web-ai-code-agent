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

/** Named delay helper */
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export abstract class BaseWebAIAdapter implements WebAIProvider {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly capabilities: ProviderCapabilities;
  abstract readonly selectors: ProviderSelectorConfig;

  protected page: any = null;
  protected lastPrompt: ProviderPrompt | null = null;

  setPage(page: any): void { this.page = page; }
  getPage(): any { return this.page; }
  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    if (!this.page) {
      return {
        healthy: true,
        authenticated: false,
        latencyMs: 0,
        message: `${this.name} loaded (Session not connected - run 'login ${this.id}' to connect)`,
        lastChecked: Date.now(),
      };
    }
    const t0 = Date.now();
    try {
      let isAuthenticated = false;
      const combined = this.selectors.inputSelectors.join(', ');
      try {
        const visible = await this.page.locator(combined).first().isVisible({ timeout: 1500 }).catch(() => false);
        if (visible) isAuthenticated = true;
      } catch { }

      return {
        healthy: true,
        authenticated: isAuthenticated,
        latencyMs: Date.now() - t0,
        message: isAuthenticated ? `${this.name} active and authenticated` : `${this.name} page loaded (login check pending)`,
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
    if (!this.page) throw new Error(`[${this.id}] No active browser page. Run 'login ${this.id}'.`);
    await this.page.goto(this.selectors.baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }

  /**
   * Fast locator: tests combined CSS query first, with single fallback
   */
  private async findInputLocator(timeoutMs = 8000): Promise<any | null> {
    if (!this.page) return null;

    // 1. Try primary selectors combined with comma (fast single round-trip in Playwright)
    const combined = this.selectors.inputSelectors.join(', ');
    try {
      const loc = this.page.locator(combined).first();
      await loc.waitFor({ state: 'visible', timeout: timeoutMs });
      return loc;
    } catch { }

    // 2. Broad fallbacks
    const fallbackCombined = [
      '#prompt-textarea',
      'div[contenteditable="true"]',
      '[role="textbox"]',
      'textarea',
      'p[data-placeholder]',
      '.ql-editor',
      '.ProseMirror',
    ].join(', ');

    try {
      const loc = this.page.locator(fallbackCombined).first();
      await loc.waitFor({ state: 'visible', timeout: 4000 });
      return loc;
    } catch { }

    return null;
  }

  async sendPrompt(prompt: ProviderPrompt): Promise<void> {
    if (!this.page) throw new Error(`[${this.id}] No active browser page. Run 'login ${this.id}'.`);
    this.lastPrompt = prompt;

    let fullPromptText = prompt.userPrompt;
    if (prompt.contextSnippets && prompt.contextSnippets.length > 0) {
      const snippets = prompt.contextSnippets
        .map((s) => `\n### File: ${s.filePath}\n\`\`\`\n${s.content}\n\`\`\``)
        .join('\n');
      fullPromptText = `${prompt.userPrompt}\n\n## Context Files:${snippets}`;
    }

    const inputEl = await this.findInputLocator(10000);
    if (!inputEl) {
      throw new Error(`[${this.id}] Could not find chat input box. Please verify you are logged in at ${this.selectors.baseUrl}`);
    }

    // Ensure element is focused and in view
    await inputEl.scrollIntoViewIfNeeded().catch(() => {});
    await inputEl.click({ force: true }).catch(() => {});
    await delay(200);

    // Text insertion with progressive fallback
    let textInserted = false;

    // Strategy A: Native Playwright fill (handles textarea and modern contenteditable Lexical/ProseMirror)
    try {
      await inputEl.fill(fullPromptText);
      await delay(250);
      const val = await inputEl.evaluate((el: any) => el.value || el.innerText || el.textContent || '').catch(() => '');
      if (val.trim().length > 0) textInserted = true;
    } catch { }

    // Strategy B: Focus + select all + keyboard insertText
    if (!textInserted) {
      try {
        await inputEl.click({ force: true });
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.press('Backspace');
        await delay(100);
        await this.page.keyboard.insertText(fullPromptText);
        await delay(300);
        const val = await inputEl.evaluate((el: any) => el.value || el.innerText || el.textContent || '').catch(() => '');
        if (val.trim().length > 0) textInserted = true;
      } catch { }
    }

    // Strategy C: DOM event dispatch
    if (!textInserted) {
      try {
        await inputEl.evaluate((el: any, text: string) => {
          if (el.isContentEditable) {
            el.innerText = text;
          } else {
            el.value = text;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }, fullPromptText);
        await delay(200);
        textInserted = true;
      } catch { }
    }

    // Strategy D: pressSequentially fallback
    if (!textInserted) {
      try {
        await inputEl.pressSequentially(fullPromptText.substring(0, 800), { delay: 5 });
        textInserted = true;
      } catch { }
    }

    await delay(400);

    // Click Submit / Send Button
    let submitted = false;

    // 1. Try combined submit button selector
    const submitCombined = this.selectors.submitButtonSelectors.join(', ');
    try {
      const btn = this.page.locator(submitCombined).first();
      const isVisible = await btn.isVisible({ timeout: 1500 }).catch(() => false);
      if (isVisible) {
        const isDisabled = await btn.evaluate((b: any) => b.disabled || b.getAttribute('aria-disabled') === 'true').catch(() => false);
        if (!isDisabled) {
          await btn.click({ force: true });
          submitted = true;
        }
      }
    } catch { }

    // 2. Try getByRole('button', { name: /send|submit/i })
    if (!submitted) {
      try {
        const roleBtn = this.page.getByRole('button', { name: /^(send|submit)/i }).first();
        const isVisible = await roleBtn.isVisible({ timeout: 1000 }).catch(() => false);
        if (isVisible) {
          await roleBtn.click({ force: true });
          submitted = true;
        }
      } catch { }
    }

    // 3. Fallback: Enter key in the input box
    if (!submitted) {
      try {
        await inputEl.focus();
        await inputEl.press('Enter');
        submitted = true;
      } catch {
        await this.page.keyboard.press('Enter');
      }
    }

    // Brief post-submit settle
    await delay(1000);
  }

  /**
   * Helper: Get current text content of the latest assistant message
   */
  private async getLatestAssistantText(): Promise<string> {
    if (!this.page) return '';
    const combined = this.selectors.lastMessageSelectors.concat(this.selectors.responseContainerSelectors).join(', ');
    try {
      const loc = this.page.locator(combined).last();
      const visible = await loc.isVisible({ timeout: 500 }).catch(() => false);
      if (visible) {
        const text = await loc.innerText().catch(() => '');
        return text.trim();
      }
    } catch { }
    return '';
  }

  /**
   * Helper: Check if any stop button / generating indicator is visible
   */
  private async isGeneratingActive(): Promise<boolean> {
    if (!this.page) return false;
    const combined = this.selectors.generatingIndicatorSelectors.join(', ');
    try {
      const visible = await this.page.locator(combined).first().isVisible({ timeout: 400 }).catch(() => false);
      return visible;
    } catch {
      return false;
    }
  }

  /**
   * Dual-strategy completion detection:
   * 1. Monitors stop button disappearance
   * 2. Monitors text length stability of latest assistant response
   */
  async waitForCompletion(timeoutMs = 120000): Promise<void> {
    if (!this.page) return;
    const start = Date.now();

    // Settle delay: give browser AI up to 3s to initialize streaming
    await delay(2500);

    let lastText = '';
    let stableTextChecks = 0;
    const requiredStableChecks = 3; // 3 checks at 1s intervals = 3 seconds stable text

    while (Date.now() - start < timeoutMs) {
      const isGenerating = await this.isGeneratingActive();

      if (isGenerating) {
        // Stop button is currently visible — AI is definitely streaming
        stableTextChecks = 0;
        await delay(1000);
        continue;
      }

      // No stop button visible — check text stability
      const currentText = await this.getLatestAssistantText();

      if (currentText.length > 0) {
        if (currentText === lastText) {
          stableTextChecks++;
          if (stableTextChecks >= requiredStableChecks) {
            // Text has been stable for 3 consecutive checks and no stop button -> Done!
            return;
          }
        } else {
          lastText = currentText;
          stableTextChecks = 0;
        }
      } else {
        // No response visible yet (could be thinking or slow first token)
        stableTextChecks++;
        if (stableTextChecks >= 5 && Date.now() - start > 15000) {
          // If 15s elapsed and nothing generated, return to prevent indefinite hang
          return;
        }
      }

      await delay(1000);
    }

    console.warn(`[${this.id}] waitForCompletion: reached timeout of ${timeoutMs}ms`);
  }

  async extractResponse(): Promise<ProviderResponse> {
    if (!this.page) throw new Error(`[${this.id}] No active browser page found.`);
    const t0 = Date.now();

    // Settle delay before final text grab
    await delay(500);

    let responseText = await this.getLatestAssistantText();

    // Fallback: search all assistant elements in DOM
    if (!responseText) {
      try {
        responseText = await this.page.evaluate(() => {
          const els = document.querySelectorAll(
            '[data-message-author-role="assistant"], article .markdown, .ds-markdown, message-content, .font-claude-message'
          );
          if (els.length > 0) {
            const last = els[els.length - 1];
            return (last as HTMLElement).innerText || '';
          }
          return '';
        });
      } catch { }
    }

    return {
      providerId: this.id,
      rawText: responseText || 'No response extracted from Web AI page.',
      durationMs: Date.now() - t0,
      finished: true,
      tokenEstimate: Math.round((responseText || '').length / 4),
      modelUsed: this.id,
    };
  }

  async closeSession(): Promise<void> { this.page = null; }
}