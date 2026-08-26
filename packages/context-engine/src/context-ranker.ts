export interface RankedContextSnippet {
  filePath: string;
  content: string;
  score: number;
  reason: string;
  tokenEstimate: number;
}

export class ContextRanker {
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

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
          if (kw && lowerContent.includes(kw.toLowerCase())) {
            score += 10;
          }
        }

        return {
          filePath: f.filePath,
          content: f.content,
          score,
          reason,
          tokenEstimate: this.estimateTokens(f.content),
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  budgetSnippets(snippets: RankedContextSnippet[], maxTokens = 8000): RankedContextSnippet[] {
    const selected: RankedContextSnippet[] = [];
    let currentTokens = 0;

    for (const snippet of snippets) {
      if (currentTokens + snippet.tokenEstimate <= maxTokens) {
        selected.push(snippet);
        currentTokens += snippet.tokenEstimate;
      } else {
        // Truncate large files to fit remaining budget
        const remainingTokens = maxTokens - currentTokens;
        if (remainingTokens > 200) {
          const maxChars = remainingTokens * 4;
          const truncatedContent = snippet.content.substring(0, maxChars) + '\n\n// ... [Content Truncated due to Context Budget]';
          selected.push({
            ...snippet,
            content: truncatedContent,
            tokenEstimate: remainingTokens,
            reason: `${snippet.reason} (Truncated to fit budget)`,
          });
          break;
        }
      }
    }

    return selected;
  }
}
