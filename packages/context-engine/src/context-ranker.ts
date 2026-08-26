export interface RankedContextSnippet {
  filePath: string;
  content: string;
  score: number;
  reason: string;
}

export class ContextRanker {
  rankFiles(
    files: Array<{ filePath: string; content: string }>,
    activeFile?: string,
    queryKeywords: string[] = [],
  ): RankedContextSnippet[] {
    return files
      .map((f) => {
        let score = 0;
        let reason = 'General context';

        if (activeFile && f.filePath === activeFile) {
          score += 100;
          reason = 'Active open editor file';
        } else if (f.filePath.endsWith('.test.ts') || f.filePath.endsWith('.spec.ts')) {
          score += 30;
          reason = 'Related test file';
        } else if (f.filePath.endsWith('package.json') || f.filePath.endsWith('tsconfig.json')) {
          score += 20;
          reason = 'Project configuration';
        }

        const lowerContent = f.content.toLowerCase();
        for (const kw of queryKeywords) {
          if (lowerContent.includes(kw.toLowerCase())) {
            score += 10;
          }
        }

        return {
          filePath: f.filePath,
          content: f.content,
          score,
          reason,
        };
      })
      .sort((a, b) => b.score - a.score);
  }
}
