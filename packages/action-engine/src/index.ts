import type { ActionPayload, ActionResult } from '@web-ai-code-agent/shared';
import { FileTools } from './file-tools.js';
import { TerminalTools } from './terminal-tools.js';
import { GitTools } from './git-tools.js';

export * from './file-tools.js';
export * from './terminal-tools.js';
export * from './git-tools.js';

export class ActionEngine {
  public fileTools: FileTools;
  public terminalTools: TerminalTools;
  public gitTools: GitTools;

  constructor(private workspaceRoot: string) {
    this.fileTools = new FileTools(workspaceRoot);
    this.terminalTools = new TerminalTools(workspaceRoot);
    this.gitTools = new GitTools(workspaceRoot);
  }

  async execute(action: ActionPayload): Promise<ActionResult> {
    const start = Date.now();
    try {
      let output: unknown;
      switch (action.type) {
        case 'file.read':
          output = await this.fileTools.readFile(action.path!);
          break;
        case 'file.write':
        case 'file.create':
          await this.fileTools.writeFile(action.path!, action.content || '');
          output = `Wrote to ${action.path}`;
          break;
        case 'file.delete':
          await this.fileTools.deleteFile(action.path!);
          output = `Deleted ${action.path}`;
          break;
        case 'file.patch':
          await this.fileTools.applyPatch(action.path!, action.patch || action.content || '');
          output = `Patched ${action.path}`;
          break;
        case 'terminal.run':
        case 'test.run':
          output = await this.terminalTools.runCommand(action.command!);
          break;
        case 'git.status':
          output = await this.gitTools.status();
          break;
        case 'git.diff':
          output = await this.gitTools.diff(action.path);
          break;
        case 'git.checkpoint':
          output = await this.gitTools.createCheckpoint(action.description || 'auto-checkpoint');
          break;
        case 'git.rollback':
          await this.gitTools.rollback();
          output = 'Rolled back local workspace changes';
          break;
        default:
          throw new Error(`Unknown action type: ${(action as any).type}`);
      }

      return {
        actionId: action.id,
        success: true,
        output,
        durationMs: Date.now() - start,
      };
    } catch (err: any) {
      return {
        actionId: action.id,
        success: false,
        error: err.message,
        durationMs: Date.now() - start,
      };
    }
  }
}
