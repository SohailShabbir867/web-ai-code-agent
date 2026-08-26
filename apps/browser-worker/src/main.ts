import { fileURLToPath } from 'node:url';
import { BrowserManager } from './browser/browser-manager.js';
import { PageController } from './browser/page-controller.js';

export * from './browser/browser-manager.js';
export * from './browser/page-controller.js';

export async function startWorkerDaemon(): Promise<BrowserManager> {
  console.log('[Browser Worker] Starting Playwright browser worker daemon...');
  const manager = new BrowserManager({ headless: true });
  await manager.launch();
  return manager;
}

const isDirectEntry = process.argv[1] && (
  fileURLToPath(import.meta.url) === process.argv[1] ||
  process.argv[1].endsWith('apps/browser-worker/dist/main.js') ||
  process.argv[1].endsWith('apps\\browser-worker\\dist\\main.js')
);

if (isDirectEntry && process.env.NODE_ENV !== 'test') {
  startWorkerDaemon().catch(console.error);
}
