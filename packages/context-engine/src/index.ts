import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { SecretScanner } from './secret-scanner.js';
import { ContextRanker, RankedContextSnippet } from './context-ranker.js';

export * from './secret-scanner.js';
export * from './context-ranker.js';

export interface ContextOptions {
  activeFile?: string;
  selection?: string;
  diagnostics?: Array<{ file: string; message: string }>;
  prompt?: string;
  maxTokens?: number;
}

export class ContextEngine {
  private secretScanner = new SecretScanner();
  private ranker = new ContextRanker();

  constructor(private workspaceRoot: string) {}

  async collectContext(options: ContextOptions): Promise<RankedContextSnippet[]> {
    const snippets: RankedContextSnippet[] = [];

    if (options.activeFile) {
      if (!this.secretScanner.isSensitiveFilePath(options.activeFile)) {
        try {
          const fullPath = path.resolve(this.workspaceRoot, options.activeFile);
          const raw = await fs.readFile(fullPath, 'utf-8');
          const { sanitized } = this.secretScanner.redactSecrets(raw);
          snippets.push({
            filePath: options.activeFile,
            content: sanitized,
            score: 100,
            reason: 'Active open file',
          });
        } catch {
          // File might not exist or be accessible
        }
      }
    }

    return snippets;
  }
}
