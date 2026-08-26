import { registerCommands } from './commands/index.js';
import { ChatPanelWebview } from './webview/chat-panel.js';

export * from './commands/index.js';
export * from './webview/chat-panel.js';

export function activate(): void {
  console.log('[VSCode Extension] Activating Web AI Code Agent Extension...');
  registerCommands();
  const panel = new ChatPanelWebview();
  console.log('[VSCode Extension] Webview panel initialized.');
}

export function deactivate(): void {
  console.log('[VSCode Extension] Deactivated.');
}
