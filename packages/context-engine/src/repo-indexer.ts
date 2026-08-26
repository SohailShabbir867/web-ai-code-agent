export interface SymbolOutline {
  name: string;
  kind: 'class' | 'function' | 'interface' | 'type' | 'const';
  signature: string;
  line: number;
}

export interface FileOutline {
  filePath: string;
  symbols: SymbolOutline[];
  summary: string;
}

export class RepoIndexer {
  /**
   * Generates a concise structural outline of a TypeScript/JavaScript source file
   * without returning the full method bodies, saving up to 90% of token budget.
   */
  generateFileOutline(filePath: string, content: string): FileOutline {
    const lines = content.split('\n');
    const symbols: SymbolOutline[] = [];

    const classRegex = /^(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z0-9_$]+)/;
    const interfaceRegex = /^(?:export\s+)?interface\s+([A-Za-z0-9_$]+)/;
    const typeRegex = /^(?:export\s+)?type\s+([A-Za-z0-9_$]+)/;
    const functionRegex = /^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\((.*?)\)/;
    const constFuncRegex = /^(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\((.*?)\)\s*=>/;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      if (classRegex.test(line)) {
        const match = line.match(classRegex)!;
        symbols.push({ name: match[1], kind: 'class', signature: line.replace(/\{.*/, '').trim(), line: i + 1 });
      } else if (interfaceRegex.test(line)) {
        const match = line.match(interfaceRegex)!;
        symbols.push({ name: match[1], kind: 'interface', signature: line.replace(/\{.*/, '').trim(), line: i + 1 });
      } else if (typeRegex.test(line)) {
        const match = line.match(typeRegex)!;
        symbols.push({ name: match[1], kind: 'type', signature: line.replace(/=.*/, '').trim(), line: i + 1 });
      } else if (functionRegex.test(line)) {
        const match = line.match(functionRegex)!;
        symbols.push({ name: match[1], kind: 'function', signature: line.replace(/\{.*/, '').trim(), line: i + 1 });
      } else if (constFuncRegex.test(line)) {
        const match = line.match(constFuncRegex)!;
        symbols.push({ name: match[1], kind: 'function', signature: line.replace(/\{.*/, '').trim(), line: i + 1 });
      }
    }

    const symbolSummaries = symbols.map((s) => `${s.kind} ${s.name} (line ${s.line})`).join(', ');
    const summary = symbolSummaries.length > 0 ? `Symbols: ${symbolSummaries}` : 'No top-level exported symbols';

    return {
      filePath,
      symbols,
      summary,
    };
  }

  /**
   * Generates a repository structural tree map with outlines.
   */
  generateRepoMap(files: Array<{ filePath: string; content: string }>): string {
    const outlines = files.map((f) => this.generateFileOutline(f.filePath, f.content));
    const lines = ['# Repository Architecture Outline\n'];

    for (const outline of outlines) {
      lines.push(`## \`${outline.filePath}\``);
      if (outline.symbols.length === 0) {
        lines.push('  *(no exported declarations)*');
      } else {
        for (const s of outline.symbols) {
          lines.push(`  - [L${s.line}] ${s.signature}`);
        }
      }
      lines.push('');
    }

    return lines.join('\n');
  }
}
