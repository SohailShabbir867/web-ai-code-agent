import { TerminalTools } from './terminal-tools.js';

export class GitTools {
  private terminal: TerminalTools;

  constructor(workspaceRoot: string) {
    this.terminal = new TerminalTools(workspaceRoot);
  }

  async isGitRepo(): Promise<boolean> {
    const res = await this.terminal.runCommand('git rev-parse --is-inside-work-tree');
    return res.exitCode === 0 && res.stdout.trim() === 'true';
  }

  async status(): Promise<string> {
    const res = await this.terminal.runCommand('git status --porcelain');
    return res.stdout;
  }

  async diff(file?: string): Promise<string> {
    const target = file ? ` -- "${file}"` : '';
    const res = await this.terminal.runCommand(`git diff${target}`);
    return res.stdout;
  }

  async createCheckpoint(checkpointName: string): Promise<{ success: boolean; hash?: string }> {
    const safeName = checkpointName.replace(/["\\]/g, '');
    const res = await this.terminal.runCommand(`git stash create "checkpoint: ${safeName}"`);
    return {
      success: res.exitCode === 0,
      hash: res.stdout.trim() || undefined,
    };
  }

  async rollback(): Promise<void> {
    await this.terminal.runCommand('git checkout -- .');
    await this.terminal.runCommand('git clean -fd');
  }
}
