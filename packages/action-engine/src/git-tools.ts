import { TerminalTools } from './terminal-tools.js';

export class GitTools {
  private terminal: TerminalTools;

  constructor(workspaceRoot: string) {
    this.terminal = new TerminalTools(workspaceRoot);
  }

  async status(): Promise<string> {
    const res = await this.terminal.runCommand('git status --porcelain');
    return res.stdout;
  }

  async diff(): Promise<string> {
    const res = await this.terminal.runCommand('git diff');
    return res.stdout;
  }

  async createCheckpoint(checkpointName: string): Promise<void> {
    await this.terminal.runCommand(`git stash create "${checkpointName}"`);
  }

  async rollback(): Promise<void> {
    await this.terminal.runCommand('git checkout -- .');
  }
}
