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

export function registerCommands(): void {
  for (const cmd of EXTENSION_COMMANDS) {
    console.log(`[VSCode Extension] Registered command: ${cmd}`);
  }
}
