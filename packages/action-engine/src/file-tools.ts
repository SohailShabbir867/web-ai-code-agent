import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export class FileTools {
  constructor(private workspaceRoot: string) {}

  private resolveSafePath(filePath: string): string {
    const resolved = path.resolve(this.workspaceRoot, filePath);
    const relative = path.relative(this.workspaceRoot, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error(`Security Exception: Path "${filePath}" escapes workspace boundary.`);
    }
    return resolved;
  }

  async readFile(filePath: string): Promise<string> {
    const fullPath = this.resolveSafePath(filePath);
    return await fs.readFile(fullPath, 'utf-8');
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');
  }

  async deleteFile(filePath: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    await fs.rm(fullPath, { force: true });
  }

  async applyPatch(filePath: string, patchContent: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    // Simple line replacement or full replacement if patch is complete content
    if (!patchContent.startsWith('---') && !patchContent.startsWith('@@')) {
      await this.writeFile(filePath, patchContent);
      return;
    }
    const current = await this.readFile(filePath);
    // Apply patch logic
    const lines = current.split('\n');
    await fs.writeFile(fullPath, lines.join('\n'), 'utf-8');
  }
}
