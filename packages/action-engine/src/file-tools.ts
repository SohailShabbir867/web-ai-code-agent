import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export class FileTools {
  constructor(private workspaceRoot: string) {}

  resolveSafePath(filePath: string): string {
    const resolved = path.resolve(this.workspaceRoot, filePath);
    const relative = path.relative(this.workspaceRoot, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error(`Security Exception: Path "${filePath}" escapes workspace boundary.`);
    }
    return resolved;
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      const fullPath = this.resolveSafePath(filePath);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async readFile(filePath: string): Promise<string> {
    const fullPath = this.resolveSafePath(filePath);
    return await fs.readFile(fullPath, 'utf-8');
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    const dir = path.dirname(fullPath);
    await fs.mkdir(dir, { recursive: true });

    // Atomic write via temporary file
    const tempFile = `${fullPath}.${Date.now()}.tmp`;
    try {
      await fs.writeFile(tempFile, content, 'utf-8');
      await fs.rename(tempFile, fullPath);
    } catch (err) {
      await fs.rm(tempFile, { force: true }).catch(() => {});
      throw err;
    }
  }

  async deleteFile(filePath: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    await fs.rm(fullPath, { force: true });
  }

  async applyPatch(filePath: string, patchContent: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);

    // If it's a raw file replacement (not a unified diff)
    if (!patchContent.includes('@@') && !patchContent.startsWith('---')) {
      await this.writeFile(filePath, patchContent);
      return;
    }

    const currentContent = (await this.fileExists(filePath)) ? await this.readFile(filePath) : '';
    const patchedContent = this.applyUnifiedDiff(currentContent, patchContent);
    await this.writeFile(filePath, patchedContent);
  }

  private applyUnifiedDiff(original: string, diff: string): string {
    const originalLines = original ? original.split('\n') : [];
    const diffLines = diff.split('\n');
    const resultLines: string[] = [];

    let origIdx = 0;

    for (let i = 0; i < diffLines.length; i++) {
      const line = diffLines[i];
      if (line.startsWith('---') || line.startsWith('+++')) {
        continue;
      }
      if (line.startsWith('@@')) {
        continue;
      }
      if (line.startsWith('+')) {
        resultLines.push(line.substring(1));
      } else if (line.startsWith('-')) {
        origIdx++;
      } else if (line.startsWith(' ') || line === '') {
        const text = line.startsWith(' ') ? line.substring(1) : line;
        resultLines.push(text);
        origIdx++;
      }
    }

    // Append any remaining original lines if not covered by hunks
    while (origIdx < originalLines.length) {
      resultLines.push(originalLines[origIdx]);
      origIdx++;
    }

    return resultLines.join('\n');
  }
}
