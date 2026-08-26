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
      return { healthy: true, authenticated: false, latencyMs: 0,
        message: `${this.name} loaded (Session not connected - run 'login ${this.id}' to connect)`,
        lastChecked: Date.now() };
    }
    const t0 = Date.now();
    try {
      let isAuthenticated = false;
      for (const sel of this.selectors.inputSelectors) {
        try {
          const visible = await this.page.locator(sel).first().isVisible({ timeout: 1000 }).catch(() => false);
          if (visible) { isAuthenticated = true; break; }
        } catch { }
      }
      return { healthy: true, authenticated: isAuthenticated, latencyMs: Date.now() - t0,
        message: isAuthenticated ? `${this.name} active and authenticated` : `${this.name} page loaded but login required`,
        lastChecked: Date.now() };
    } catch (err: any) {
      return { healthy: false, authenticated: false, latencyMs: 0,
        message: `Health check error: ${err.message}`, lastChecked: Date.now() };
    }
  }

  async openSession(): Promise<void> {
    if (!this.page) throw new Error(`[${this.id}] No active browser page. Run 'login ${this.id}'.`);
    await this.page.goto(this.selectors.baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  }

  private async findFirstVisible(selectors: string[], timeoutMs = 5000): Promise<any | null> {
    for (const sel of selectors) {
      try {
        const loc = this.page.locator(sel).first();
        await loc.waitFor({ state: 'visible', timeout: timeoutMs });
        return loc;
      } catch { }
    }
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

    let inputEl: any = await this.findFirstVisible(this.selectors.inputSelectors, 5000);
    if (!inputEl) {
      const fallbacks = [
        '[role="textbox"]', '#prompt-textarea',
        'div[contenteditable="true"]#prompt-textarea',
        'div[contenteditable="true"]', '.ql-editor', '.ProseMirror', 'textarea',
      ];
      inputEl = await this.findFirstVisible(fallbacks, 8000);
    }
    if (!inputEl) {
      throw new Error(`[${this.id}] Could not find chat input box after 13s. Verify login at ${this.selectors.baseUrl}`);
    }

    let inserted = false;
    for (let attempt = 1; attempt <= 3 && !inserted; attempt++) {
      try {
        const tagName: string = await inputEl.evaluate((el: HTMLElement) => el.tagName.toLowerCase()).catch(() => 'div');
        const isContentEditable: boolean = await inputEl.evaluate((el: HTMLElement) => el.isContentEditable).catch(() => false);
        await inputEl.click();
        await delay(150);
        if (tagName === 'textarea' || tagName === 'input') {
          await inputEl.fill(fullPromptText);
        } else if (isContentEditable) {
          await this.page.keyboard.press('Control+A');
          await this.page.keyboard.press('Backspace');
          await delay(100);
          await this.page.keyboard.insertText(fullPromptText);
        } else {
          await inputEl.fill(fullPromptText);
        }
        await delay(400);
        const insertedText: string = await inputEl.evaluate((el: HTMLElement) =>
          (el as any).value || el.innerText || el.textContent || ''
        ).catch(() => '');
        if (insertedText.trim().length > 0) {
          inserted = true;
        } else if (attempt < 3) {
          await inputEl.click();
          await this.page.keyboard.press('Control+A');
          await this.page.keyboard.press('Backspace');
          await delay(200);
          await inputEl.pressSequentially(fullPromptText.substring(0, 500), { delay: 15 });
          inserted = true;
        }
      } catch (err: any) {
        if (attempt === 3) throw new Error(`[${this.id}] Failed to insert text after 3 attempts: ${err.message}`);
        await delay(500 * attempt);
      }
    }

    await delay(600);

    let submitClicked = false;
    for (const sel of this.selectors.submitButtonSelectors) {
      try {
        const btn = this.page.locator(sel).first();
        const isVisible = await btn.isVisible({ timeout: 1000 }).catch(() => false);
        if (!isVisible) continue;
        const isDisabled = await btn.evaluate((b: HTMLButtonElement) =>
          b.disabled || b.getAttribute('aria-disabled') === 'true'
        ).catch(() => false);
        if (!isDisabled) { await btn.click(); submitClicked = true; break; }
      } catch { }
    }

    if (!submitClicked) {
      try {
        const sendBtn = this.page.getByRole('button', { name: /^(send|submit)/i });
        const count = await sendBtn.count().catch(() => 0);
        if (count > 0) {
          const btn = sendBtn.first();
          const isDisabled = await btn.evaluate((b: HTMLButtonElement) =>
            b.disabled || b.getAttribute('aria-disabled') === 'true'
          ).catch(() => false);
          if (!isDisabled) { await btn.click(); submitClicked = true; }
        }
      } catch { }
    }

    if (!submitClicked) await this.page.keyboard.press('Enter');
  }

  async waitForCompletion(timeoutMs = 120000): Promise<void> {
    if (!this.page) return;
    const start = Date.now();
    await delay(2000);
    let consecutiveDoneChecks = 0;
    const requiredConsecutiveDone = 2;
    while (Date.now() - start < timeoutMs) {
      let isGenerating = false;
      for (const sel of this.selectors.generatingIndicatorSelectors) {
        try {
          const visible = await this.page.locator(sel).first().isVisible({ timeout: 500 }).catch(() => false);
          if (visible) { isGenerating = true; break; }
        } catch { }
      }
      if (!isGenerating) {
        consecutiveDoneChecks++;
        if (consecutiveDoneChecks >= requiredConsecutiveDone) return;
      } else {
        consecutiveDoneChecks = 0;
      }
      await delay(1000);
    }
    console.warn(`[${this.id}] waitForCompletion: timed out after ${timeoutMs}ms`);
  }

  async extractResponse(): Promise<ProviderResponse> {
    if (!this.page) throw new Error(`[${this.id}] No active browser page found.`);
    const t0 = Date.now();
    let responseText = '';
    for (const sel of this.selectors.lastMessageSelectors) {
      try {
        const loc = this.page.locator(sel).last();
        const visible = await loc.isVisible({ timeout: 2000 }).catch(() => false);
        if (visible) {
          responseText = await loc.innerText().catch(() => '');
          if (responseText.trim().length > 0) break;
        }
      } catch { }
    }
    if (!responseText) {
      for (const sel of this.selectors.responseContainerSelectors) {
        try {
          const loc = this.page.locator(sel).last();
          const visible = await loc.isVisible({ timeout: 2000 }).catch(() => false);
          if (visible) {
            responseText = await loc.innerText().catch(() => '');
            if (responseText.trim().length > 0) break;
          }
        } catch { }
      }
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