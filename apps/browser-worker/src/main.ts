import { BrowserManager } from './browser/browser-manager.js';
import { PageController } from './browser/page-controller.js';

export * from './browser/browser-manager.js';
export * from './browser/page-controller.js';

async function main() {
  console.log('[Browser Worker] Starting Playwright browser worker daemon...');
  const manager = new BrowserManager({ headless: true });
  await manager.launch();
}

if (process.env.NODE_ENV !== 'test') {
  main().catch(console.error);
}
