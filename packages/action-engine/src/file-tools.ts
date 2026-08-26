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

  /**
   * Applies patches with multi-strategy fallbacks:
   * 1. ACI Search & Replace blocks (<<<<<<< SEARCH ... ======= ... >>>>>>>)
   * 2. Unified Diff Hunks (--- / +++ / @@)
   * 3. Whole file replacement
   */
  async applyPatch(filePath: string, patchContent: string): Promise<void> {
    const fullPath = this.resolveSafePath(filePath);
    const currentContent = (await this.fileExists(filePath)) ? await this.readFile(filePath) : '';

    // Strategy 1: Check for ACI Search/Replace blocks (SWE-agent / Aider standard)
    if (patchContent.includes('<<<<<<< SEARCH') && patchContent.includes('=======')) {
      const patched = this.applySearchReplaceBlocks(currentContent, patchContent);
      await this.writeFile(filePath, patched);
      return;
    }

    // Strategy 2: Unified diff hunks
    if (patchContent.includes('@@') || patchContent.startsWith('---')) {
      const patched = this.applyUnifiedDiff(currentContent, patchContent);
      await this.writeFile(filePath, patched);
      return;
    }

    // Strategy 3: Full file replacement
    await this.writeFile(filePath, patchContent);
  }

  /**
   * Parses and executes multiple <<<<<<< SEARCH ... ======= ... >>>>>>> blocks
   * with exact and whitespace-tolerant fuzzy matching.
   */
  applySearchReplaceBlocks(original: string, patch: string): string {
    const blockRegex = /<{7}\s*SEARCH\s*\n([\s\S]*?)\n={7}\s*\n([\s\S]*?)\n>{7}/g;
    let result = original;
    let match: RegExpExecArray | null;

    while ((match = blockRegex.exec(patch)) !== null) {
      const searchBlock = match[1];
      const replaceBlock = match[2];
      result = this.replaceSearchBlock(result, searchBlock, replaceBlock);
    }

    return result;
  }

  /**
   * Replaces a search block within text, first attempting exact match,
   * then falling back to line-trimmed fuzzy matching.
   */
  replaceSearchBlock(original: string, search: string, replace: string): string {
    // 1. Direct exact match
    if (original.includes(search)) {
      return original.replace(search, replace);
    }

    // 2. Whitespace-trimmed line match
    const origLines = original.split('\n');
    const searchLines = search.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    if (searchLines.length === 0) return original;

    for (let i = 0; i <= origLines.length - searchLines.length; i++) {
      let matches = true;
      for (let j = 0; j < searchLines.length; j++) {
        if (origLines[i + j].trim() !== searchLines[j]) {
          matches = false;
          break;
        }
      }

      if (matches) {
        const replaceLines = replace.split('\n');
        origLines.splice(i, searchLines.length, ...replaceLines);
        return origLines.join('\n');
      }
    }

    // If block not found, return unchanged
    return original;
  }

  private applyUnifiedDiff(original: string, diff: string): string {
    const originalLines = original ? original.split('\n') : [];
    const diffLines = diff.split('\n');
    const resultLines: string[] = [];

    let origIdx = 0;

    for (let i = 0; i < diffLines.length; i++) {
      const line = diffLines[i];
      if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('@@')) {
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

    while (origIdx < originalLines.length) {
      resultLines.push(originalLines[origIdx]);
      origIdx++;
    }

    return resultLines.join('\n');
  }
}
