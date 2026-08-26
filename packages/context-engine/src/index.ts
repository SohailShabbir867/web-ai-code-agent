import { SecretScanner } from './secret-scanner.js';
import { ContextRanker, RankedContextSnippet } from './context-ranker.js';
import { RepoIndexer, FileOutline } from './repo-indexer.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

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

/** Directories to always skip when scanning workspace files. */
const IGNORED_DIRS = new Set([
  'node_modules', '.git', 'dist', 'out', '.cache', '.turbo',
  'coverage', '.next', '.nuxt', '__pycache__', '.venv', 'vendor',
]);

/** File extensions considered source code (text files safe to read). */
const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.json', '.yaml', '.yml', '.toml',
  '.md', '.txt', '.html', '.css', '.scss',
  '.py', '.go', '.rs', '.java', '.rb', '.sh', '.bash',
  '.sql', '.graphql', '.prisma', '.env.example',
  '.vue', '.svelte', '.astro',
]);

/** Maximum file size in bytes to include in context (512 KB). */
const MAX_FILE_SIZE = 512 * 1024;

export class ContextEngine {
  private scanner: SecretScanner;
  private ranker: ContextRanker;
  private indexer: RepoIndexer;

  constructor(private workspaceRoot: string) {
    this.scanner = new SecretScanner();
    this.ranker = new ContextRanker();
    this.indexer = new RepoIndexer();
  }

  /**
   * Recursively walks the workspace directory and collects text source files,
   * skipping ignored directories, binary files, and files exceeding the size limit.
   */
  private async scanWorkspaceFiles(
    dir: string,
    maxFiles = 200,
  ): Promise<Array<{ filePath: string; content: string }>> {
    const files: Array<{ filePath: string; content: string }> = [];

    const walk = async (currentDir: string): Promise<void> => {
      if (files.length >= maxFiles) return;

      let entries: import('node:fs').Dirent[];
      try {
        entries = await fs.readdir(currentDir, { withFileTypes: true });
      } catch {
        return; // Permission denied or inaccessible directory
      }

      for (const entry of entries) {
        if (files.length >= maxFiles) break;

        if (entry.isDirectory()) {
          if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
            await walk(path.join(currentDir, entry.name));
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (!TEXT_EXTENSIONS.has(ext)) continue;

          const fullPath = path.join(currentDir, entry.name);
          try {
            const stat = await fs.stat(fullPath);
            if (stat.size > MAX_FILE_SIZE || stat.size === 0) continue;

            const content = await fs.readFile(fullPath, 'utf-8');
            const relativePath = path.relative(this.workspaceRoot, fullPath).replace(/\\/g, '/');
            files.push({ filePath: relativePath, content });
          } catch {
            // Skip unreadable files
          }
        }
      }
    };

    await walk(dir);
    return files;
  }

  async collectContext(query: ContextQuery): Promise<RankedContextSnippet[]> {
    // Scan real workspace files instead of using hardcoded placeholders
    const candidateFiles = await this.scanWorkspaceFiles(this.workspaceRoot);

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
