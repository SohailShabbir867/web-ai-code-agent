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

  /**
   * Returns the active non-closed page, auto-recovering across tab changes
   */
  protected getActivePage(): any {
    if (!this.page) return null;
    try {
      if (this.page.isClosed()) {
        const pages = this.page.context().pages().filter((p: any) => !p.isClosed());
        this.page = pages.length > 0 ? pages[pages.length - 1] : null;
      }
    } catch { }
    return this.page;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const page = this.getActivePage();
    if (!page) {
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
        const visible = await page.locator(combined).first().isVisible({ timeout: 1200 }).catch(() => false);
        if (visible) isAuthenticated = true;
      } catch { }

      return {
        healthy: true,
        authenticated: isAuthenticated,
        latencyMs: Date.now() - t0,
        message: isAuthenticated ? `${this.name} active and authenticated` : `${this.name} page loaded (login required)`,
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
    const page = this.getActivePage();
    if (!page) throw new Error(`[${this.id}] No active browser page. Run 'login ${this.id}'.`);
    await page.goto(this.selectors.baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }

  /**
   * Fast locator: combined CSS query with 5s timeout
   */
  private async findInputLocator(timeoutMs = 5000): Promise<any | null> {
    const page = this.getActivePage();
    if (!page) return null;

    const combined = this.selectors.inputSelectors.join(', ');
    try {
      const loc = page.locator(combined).first();
      await loc.waitFor({ state: 'visible', timeout: timeoutMs });
      return loc;
    } catch { }

    const fallbackCombined = [
      '#prompt-textarea:not(.wcDTda_fallbackTextarea)',
      'div#prompt-textarea',
      'div.ProseMirror',
      'div[contenteditable="true"]',
      '[role="textbox"]',
      'p[data-placeholder]',
      'textarea:not(.wcDTda_fallbackTextarea)',
    ].join(', ');

    try {
      const loc = page.locator(fallbackCombined).first();
      await loc.waitFor({ state: 'visible', timeout: 2000 });
      return loc;
    } catch { }

    return null;
  }

  async sendPrompt(prompt: ProviderPrompt): Promise<void> {
    const page = this.getActivePage();
    if (!page) throw new Error(`[${this.id}] No active browser page. Run 'login ${this.id}'.`);
    this.lastPrompt = prompt;

    let fullPromptText = prompt.userPrompt;
    if (prompt.contextSnippets && prompt.contextSnippets.length > 0) {
      const snippets = prompt.contextSnippets
        .map((s) => `\n### File: ${s.filePath}\n\`\`\`\n${s.content}\n\`\`\``)
        .join('\n');
      fullPromptText = `${prompt.userPrompt}\n\n## Context Files:${snippets}`;
    }

    // 1. Fast locate
    const inputEl = await this.findInputLocator(5000);
    if (!inputEl) {
      throw new Error(`[${this.id}] Could not find chat input box. Please verify you are logged in at ${this.selectors.baseUrl}`);
    }

    // 2. Focus
    await inputEl.scrollIntoViewIfNeeded().catch(() => {});
    await inputEl.click({ force: true }).catch(() => {});
    await delay(50);

    // 3. Fast direct keyboard insert
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await delay(30);
    await page.keyboard.insertText(fullPromptText);
    await delay(100);

    // 4. Verify text was inserted, fallback if needed
    const val = await inputEl.evaluate((el: any) => el.value || el.innerText || el.textContent || '').catch(() => '');
    if (!val || val.trim().length === 0) {
      await inputEl.click({ force: true });
      await inputEl.pressSequentially(fullPromptText, { delay: 1 });
      await delay(100);
    }

    // 5. Submit
    let submitted = false;
    const submitCombined = this.selectors.submitButtonSelectors.join(', ');
    try {
      const btn = page.locator(submitCombined).first();
      const isVisible = await btn.isVisible({ timeout: 400 }).catch(() => false);
      if (isVisible) {
        const disabled = await btn.evaluate((b: any) => b.disabled || b.getAttribute('aria-disabled') === 'true').catch(() => false);
        if (!disabled) {
          await btn.click({ force: true });
          submitted = true;
        }
      }
    } catch { }

    if (!submitted) {
      await page.keyboard.press('Enter');
      submitted = true;
    }

    await delay(300);
  }

  private async getLatestAssistantText(): Promise<string> {
    const page = this.getActivePage();
    if (!page) return '';
    const combined = this.selectors.lastMessageSelectors.concat(this.selectors.responseContainerSelectors).join(', ');
    try {
      const loc = page.locator(combined).last();
      const visible = await loc.isVisible({ timeout: 300 }).catch(() => false);
      if (visible) {
        const text = await loc.innerText().catch(() => '');
        return text.trim();
      }
    } catch { }
    return '';
  }

  private async isGeneratingActive(): Promise<boolean> {
    const page = this.getActivePage();
    if (!page) return false;
    const combined = this.selectors.generatingIndicatorSelectors.join(', ');
    try {
      const visible = await page.locator(combined).first().isVisible({ timeout: 200 }).catch(() => false);
      return visible;
    } catch {
      return false;
    }
  }

  /**
   * Fast completion detection with 400ms polling
   */
  async waitForCompletion(timeoutMs = 120000): Promise<void> {
    const page = this.getActivePage();
    if (!page) return;
    const start = Date.now();

    // Settle delay: give browser AI 800ms to start streaming
    await delay(800);

    let lastText = '';
    let stableChecks = 0;
    let hadStopButton = false;

    while (Date.now() - start < timeoutMs) {
      const isGenerating = await this.isGeneratingActive();

      if (isGenerating) {
        hadStopButton = true;
        stableChecks = 0;
        await delay(400);
        continue;
      }

      const currentText = await this.getLatestAssistantText();

      if (currentText.length > 0) {
        // If stop button was visible and just disappeared, we're done!
        if (hadStopButton) {
          await delay(300);
          return;
        }

        if (currentText === lastText) {
          stableChecks++;
          if (stableChecks >= 2) {
            // Text stable for 2 consecutive checks (~800ms) with no stop button -> Done!
            return;
          }
        } else {
          lastText = currentText;
          stableChecks = 0;
        }
      } else {
        if (Date.now() - start > 10000) {
          return;
        }
      }

      await delay(400);
    }
  }

  async extractResponse(): Promise<ProviderResponse> {
    const page = this.getActivePage();
    if (!page) throw new Error(`[${this.id}] No active browser page found.`);
    const t0 = Date.now();

    await delay(200);

    let responseText = await this.getLatestAssistantText();

    if (!responseText) {
      try {
        responseText = await page.evaluate(() => {
          const els = document.querySelectorAll(
            '[role="assistant"], div.text-message, .markdown.prose, .markdown, .ds-markdown, message-content, .font-claude-message, [data-message-author-role="assistant"]'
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