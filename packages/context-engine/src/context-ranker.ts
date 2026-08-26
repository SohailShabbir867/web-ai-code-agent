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
    const skipped: RankedContextSnippet[] = [];
    let currentTokens = 0;

    // First pass: greedily take snippets (already sorted by score) that fit as-is. Snippets that
    // don't fit are deferred to `skipped` instead of immediately truncated — a smaller, lower-scored
    // snippet later in the list may still fit the remaining budget and shouldn't be crowded out by
    // an oversized higher-scored one.
    for (const snippet of snippets) {
      if (currentTokens + snippet.tokenEstimate <= maxTokens) {
        selected.push(snippet);
        currentTokens += snippet.tokenEstimate;
      } else {
        skipped.push(snippet);
      }
    }

    // Second pass: if there's meaningful budget left over, spend it by truncating the
    // highest-scored snippet that didn't fit (skipped preserves score-descending order).
    const remainingTokens = maxTokens - currentTokens;
    if (remainingTokens > 200 && skipped.length > 0) {
      const best = skipped[0];
      const maxChars = remainingTokens * 4;
      const truncatedContent = best.content.substring(0, maxChars) + '\n\n// ... [Content Truncated due to Context Budget]';
      selected.push({
        ...best,
        content: truncatedContent,
        tokenEstimate: remainingTokens,
        reason: `${best.reason} (Truncated to fit budget)`,
      });
    }

    return selected;
  }
}
