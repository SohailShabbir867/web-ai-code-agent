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

  /**
   * Validates that a required field exists on the action payload.
   * Throws a descriptive error instead of crashing with "Cannot read properties of undefined".
   */
  private requireField<T>(action: ActionPayload, field: keyof ActionPayload, label: string): NonNullable<T> {
    const value = action[field];
    if (value === undefined || value === null || value === '') {
      throw new Error(
        `ACTION_ERROR: Action "${action.type}" (id: ${action.id}) requires a "${label}" field, but it was ${value === '' ? 'empty' : 'missing'}.`,
      );
    }
    return value as NonNullable<T>;
  }

  async execute(action: ActionPayload): Promise<ActionResult> {
    const start = Date.now();
    try {
      let output: unknown;
      switch (action.type) {
        case 'file.read': {
          const filePath = this.requireField<string>(action, 'path', 'path');
          output = await this.fileTools.readFile(filePath);
          break;
        }
        case 'file.write':
        case 'file.create': {
          const filePath = this.requireField<string>(action, 'path', 'path');
          await this.fileTools.writeFile(filePath, action.content || '');
          output = `Wrote to ${filePath}`;
          break;
        }
        case 'file.delete': {
          const filePath = this.requireField<string>(action, 'path', 'path');
          await this.fileTools.deleteFile(filePath);
          output = `Deleted ${filePath}`;
          break;
        }
        case 'file.patch': {
          const filePath = this.requireField<string>(action, 'path', 'path');
          const patchContent = action.patch || action.content;
          if (!patchContent) {
            throw new Error(`ACTION_ERROR: Action "file.patch" requires either "patch" or "content" field.`);
          }
          await this.fileTools.applyPatch(filePath, patchContent);
          output = `Patched ${filePath}`;
          break;
        }
        case 'file.rename': {
          const sourcePath = this.requireField<string>(action, 'path', 'path');
          const targetPath = this.requireField<string>(action, 'targetPath', 'targetPath');
          const content = await this.fileTools.readFile(sourcePath);
          await this.fileTools.writeFile(targetPath, content);
          await this.fileTools.deleteFile(sourcePath);
          output = `Renamed ${sourcePath} → ${targetPath}`;
          break;
        }
        case 'terminal.run':
        case 'test.run': {
          const command = this.requireField<string>(action, 'command', 'command');
          output = await this.terminalTools.runCommand(command);
          break;
        }
        case 'search.workspace':
        case 'symbol.find':
        case 'diagnostics.get': {
          // These action types require IDE integration (VS Code Language Server).
          // In standalone CLI mode, return a descriptive message.
          output = { message: `Action type "${action.type}" requires VS Code extension integration. Query: ${action.query || 'none'}` };
          break;
        }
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
          throw new Error(`ACTION_ERROR: Unknown action type "${(action as any).type}". Supported types: file.read, file.write, file.create, file.delete, file.patch, file.rename, terminal.run, test.run, git.status, git.diff, git.checkpoint, git.rollback`);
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
