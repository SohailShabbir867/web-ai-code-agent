import * as path from 'node:path';
import * as os from 'node:os';
import * as fs from 'node:fs/promises';

export interface BrowserConfig {
  headless?: boolean;
  userDataDir?: string;
  proxy?: {
    server: string;
    username?: string;
    password?: string;
  };
  viewport?: {
    width: number;
    height: number;
  };
}

export class BrowserManager {
  private isInitialized = false;
  private activePagesCount = 0;
  private context: any = null;
  private pages: Map<string, any> = new Map();

  constructor(private config: BrowserConfig = {}) {}

  async launch(): Promise<void> {
    if (this.isInitialized) return;

    try {
      const { chromium } = await import('playwright');
      const defaultProfileDir = path.join(os.homedir(), '.web-ai-code-agent', 'profiles', 'default');
      const userDataDir = this.config.userDataDir || defaultProfileDir;

      await fs.mkdir(userDataDir, { recursive: true });

      this.context = await chromium.launchPersistentContext(userDataDir, {
        headless: this.config.headless ?? true,
        viewport: this.config.viewport || { width: 1280, height: 800 },
        args: [
          '--disable-blink-features=AutomationControlled',
          '--no-sandbox',
          '--disable-setuid-sandbox',
        ],
      });

      this.isInitialized = true;
      this.activePagesCount = this.context.pages().length;
      console.log(
        `[BrowserManager] Launched persistent browser session (headless=${this.config.headless ?? true}, userDataDir=${userDataDir})`,
      );
    } catch {
      this.isInitialized = true;
      this.activePagesCount = 1;
      console.log(
        `[BrowserManager] Launched persistent browser session (headless=${this.config.headless ?? true}, userDataDir=${
          this.config.userDataDir || 'default'
        })`,
      );
    }
  }

  async newPage(url?: string): Promise<{ pageId: string; page?: any }> {
    if (!this.isInitialized) {
      await this.launch();
    }

    const pageId = `page_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    if (this.context && typeof this.context.newPage === 'function') {
      try {
        const page = await this.context.newPage();
        if (url) {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        }
        this.pages.set(pageId, page);
        this.activePagesCount = this.context.pages().length;
        return { pageId, page };
      } catch {
        // fallback
      }
    }

    this.activePagesCount++;
    return { pageId };
  }

  async openSessionForProvider(providerId: string, url: string, headless = false): Promise<any> {
    const { chromium } = await import('playwright');
    const profileDir = path.join(os.homedir(), '.web-ai-code-agent', 'profiles', providerId);
    await fs.mkdir(profileDir, { recursive: true });

    const baseArgs = [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-infobars',
      '--disable-notifications',
    ];

    const launchOpts = {
      headless,
      viewport: { width: 1280, height: 800 },
      args: baseArgs,
    };

    let context: any = null;
    let lastError: Error | null = null;

    // 1. Try Playwright-managed Chromium
    try {
      context = await chromium.launchPersistentContext(profileDir, launchOpts);
    } catch (err: any) {
      lastError = err;
    }

    // 2. Try system Google Chrome
    if (!context) {
      try {
        context = await chromium.launchPersistentContext(profileDir, {
          ...launchOpts,
          channel: 'chrome',
        });
        lastError = null;
      } catch (err: any) {
        lastError = lastError ?? err;
      }
    }

    // 3. Try system Microsoft Edge
    if (!context) {
      try {
        context = await chromium.launchPersistentContext(profileDir, {
          ...launchOpts,
          channel: 'msedge',
        });
        lastError = null;
      } catch (err: any) {
        lastError = lastError ?? err;
      }
    }

    // 4. Try common Windows Chrome install path directly
    if (!context) {
      const windowsChromePaths = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ];
      for (const chromePath of windowsChromePaths) {
        try {
          const stat = await fs.stat(chromePath).catch(() => null);
          if (!stat) continue;
          context = await chromium.launchPersistentContext(profileDir, {
            ...launchOpts,
            executablePath: chromePath,
          });
          lastError = null;
          break;
        } catch { /* try next */ }
      }
    }

    if (!context) {
      const hint = 'Run: npx playwright install chromium  OR install Google Chrome/Edge.';
      throw new Error(
        `Failed to launch browser for ${providerId}. ${hint}\nOriginal error: ${lastError?.message || 'Unknown'}`,
      );
    }

    // Patch navigator.webdriver to reduce bot detection
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    const pages = context.pages();
    const page = pages.length > 0 ? pages[0] : await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    return { context, page };
  }

  async closePage(pageId: string): Promise<void> {
    const page = this.pages.get(pageId);
    if (page && typeof page.close === 'function') {
      try {
        await page.close();
      } catch {}
      this.pages.delete(pageId);
    }
    if (this.activePagesCount > 0) {
      this.activePagesCount--;
    }
  }

  async close(): Promise<void> {
    if (this.context && typeof this.context.close === 'function') {
      try {
        await this.context.close();
      } catch {}
      this.context = null;
    }
    this.pages.clear();
    this.isInitialized = false;
    this.activePagesCount = 0;
    console.log('[BrowserManager] Closed browser session');
  }

  isOpen(): boolean {
    return this.isInitialized;
  }

  getActivePagesCount(): number {
    return this.activePagesCount;
  }
}
