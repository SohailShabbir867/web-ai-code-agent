export interface BrowserConfig {
  headless?: boolean;
  userDataDir?: string;
}

export class BrowserManager {
  private isInitialized = false;

  constructor(private config: BrowserConfig = {}) {}

  async launch(): Promise<void> {
    this.isInitialized = true;
    console.log(`[BrowserManager] Launched browser session (headless=${this.config.headless ?? true})`);
  }

  async close(): Promise<void> {
    this.isInitialized = false;
    console.log('[BrowserManager] Closed browser session');
  }

  isOpen(): boolean {
    return this.isInitialized;
  }
}
