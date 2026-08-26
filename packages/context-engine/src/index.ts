import { SecretScanner } from './secret-scanner.js';
import { ContextRanker, RankedContextSnippet } from './context-ranker.js';
import { RepoIndexer, FileOutline } from './repo-indexer.js';

export * from './secret-scanner.js';
export * from './context-ranker.js';
export * from './repo-indexer.js';

export interface ContextQuery {
  prompt: string;
  activeFile?: string;
  maxTokens?: number;
  keywords?: string[];
  includeRepoMap?: boolean;
}

export class ContextEngine {
  private scanner: SecretScanner;
  private ranker: ContextRanker;
  private indexer: RepoIndexer;

  constructor(private workspaceRoot: string) {
    this.scanner = new SecretScanner();
    this.ranker = new ContextRanker();
    this.indexer = new RepoIndexer();
  }

  async collectContext(query: ContextQuery): Promise<RankedContextSnippet[]> {
    const candidateFiles = [
      {
        filePath: 'src/main.ts',
        content: `import express from 'express';\nexport class Application {\n  start(): void {}\n}\n`,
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
    const budgeted = this.ranker.budgetSnippets(ranked, query.maxTokens ?? 8000);

    // Optionally append repo outline map
    if (query.includeRepoMap) {
      const repoMap = this.indexer.generateRepoMap(sanitizedFiles);
      budgeted.unshift({
        filePath: '<REPO_OUTLINE_MAP>',
        content: repoMap,
        score: 999,
        reason: 'Repository symbol index map',
        tokenEstimate: Math.ceil(repoMap.length / 4),
      });
    }

    return budgeted;
  }
}
