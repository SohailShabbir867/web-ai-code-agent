import { SecretScanner } from './secret-scanner.js';
import { ContextRanker, RankedContextSnippet } from './context-ranker.js';

export * from './secret-scanner.js';
export * from './context-ranker.js';

export interface ContextQuery {
  prompt: string;
  activeFile?: string;
  maxTokens?: number;
  keywords?: string[];
}

export class ContextEngine {
  private scanner: SecretScanner;
  private ranker: ContextRanker;

  constructor(private workspaceRoot: string) {
    this.scanner = new SecretScanner();
    this.ranker = new ContextRanker();
  }

  async collectContext(query: ContextQuery): Promise<RankedContextSnippet[]> {
    // In local dev/mock, return sample workspace files sanitized with SecretScanner
    const candidateFiles = [
      {
        filePath: 'src/main.ts',
        content: `import express from 'express';\nconst app = express();\napp.listen(3000);\n`,
      },
      {
        filePath: 'package.json',
        content: `{\n  "name": "sample-app",\n  "version": "1.0.0"\n}\n`,
      },
    ];

    // Filter out sensitive files
    const safeFiles = candidateFiles.filter((f) => !this.scanner.isSensitiveFilePath(f.filePath));

    // Sanitize any inline secrets
    const sanitizedFiles = safeFiles.map((f) => {
      const { sanitized } = this.scanner.redactSecrets(f.content);
      return { filePath: f.filePath, content: sanitized };
    });

    const keywords = query.keywords || query.prompt.split(/\s+/);
    const ranked = this.ranker.rankFiles(sanitizedFiles, query.activeFile, keywords);
    return this.ranker.budgetSnippets(ranked, query.maxTokens ?? 8000);
  }
}
