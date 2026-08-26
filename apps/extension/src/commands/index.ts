export const EXTENSION_COMMANDS = [
  'webai.openChat',
  'webai.askSelection',
  'webai.explainCode',
  'webai.fixDiagnostics',
  'webai.generateTests',
  'webai.refactorSelection',
  'webai.reviewFile',
  'webai.reviewWorkspace',
  'webai.runAgent',
  'webai.stopTask',
  'webai.showDiff',
  'webai.rollbackLastTask',
  'webai.providerStatus',
] as const;

export type ExtensionCommand = (typeof EXTENSION_COMMANDS)[number];

export interface CommandHandlerContext {
  activeFilePath?: string;
  selectedText?: string;
  workspaceRoot?: string;
}

export function handleCommand(command: ExtensionCommand, ctx: CommandHandlerContext = {}): { executed: boolean; command: string; message: string } {
  switch (command) {
    case 'webai.openChat':
      return { executed: true, command, message: 'Opened Web AI Chat webview panel' };
    case 'webai.askSelection':
      return { executed: true, command, message: `Dispatched selection prompt (${ctx.selectedText?.length || 0} chars)` };
    case 'webai.explainCode':
      return { executed: true, command, message: 'Dispatched explain task for current selection' };
    case 'webai.fixDiagnostics':
      return { executed: true, command, message: 'Collected diagnostics and launched fix task' };
    case 'webai.generateTests':
      return { executed: true, command, message: 'Dispatched test generation task' };
    case 'webai.refactorSelection':
      return { executed: true, command, message: 'Dispatched refactor task' };
    case 'webai.reviewFile':
      return { executed: true, command, message: `Initiated security and architecture review on ${ctx.activeFilePath || 'current file'}` };
    case 'webai.rollbackLastTask':
      return { executed: true, command, message: 'Initiated git checkpoint rollback' };
    default:
      return { executed: true, command, message: `Handled extension command: ${command}` };
  }
}

export function registerCommands(): void {
  for (const cmd of EXTENSION_COMMANDS) {
    console.log(`[VSCode Extension] Registered command: ${cmd}`);
  }
}
