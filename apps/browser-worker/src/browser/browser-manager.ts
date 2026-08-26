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

  constructor(private config: BrowserConfig = {}) {}

  async launch(): Promise<void> {
    this.isInitialized = true;
    this.activePagesCount = 1;
    console.log(
      `[BrowserManager] Launched persistent browser session (headless=${this.config.headless ?? true}, userDataDir=${
        this.config.userDataDir || 'default'
      })`,
    );
  }

  async newPage(): Promise<{ pageId: string }> {
    if (!this.isInitialized) {
      await this.launch();
    }
    this.activePagesCount++;
    const pageId = `page_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    return { pageId };
  }

  async closePage(pageId: string): Promise<void> {
    if (this.activePagesCount > 0) {
      this.activePagesCount--;
    }
  }

  async close(): Promise<void> {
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
