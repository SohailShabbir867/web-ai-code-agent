import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ActionRiskLevel } from '@web-ai-code-agent/shared';

const execAsync = promisify(exec);

export class TerminalTools {
  constructor(private workspaceRoot: string) {}

  classifyRisk(command: string): ActionRiskLevel {
    const trimmed = command.trim().toLowerCase();

    // Critical destructive commands
    if (
      trimmed.startsWith('rm -rf') ||
      trimmed.startsWith('rmdir /s') ||
      trimmed.startsWith('del /f /s /q') ||
      trimmed.startsWith('git reset --hard') ||
      trimmed.includes('format ') ||
      trimmed.includes('drop database') ||
      trimmed.includes('mkfs') ||
      (trimmed.includes('curl ') && trimmed.includes('| bash')) ||
      (trimmed.includes('wget ') && trimmed.includes('| bash')) ||
      (trimmed.includes('iex') && trimmed.includes('downloadstring'))
    ) {
      return 'critical';
    }

    // High risk modifications (installs, environment changes, migrations)
    if (
      trimmed.startsWith('npm install') ||
      trimmed.startsWith('npm i ') ||
      trimmed.startsWith('pnpm add') ||
      trimmed.startsWith('pnpm install') ||
      trimmed.startsWith('yarn add') ||
      trimmed.startsWith('bun add') ||
      trimmed.includes('prisma migrate') ||
      trimmed.includes('typeorm migration') ||
      trimmed.startsWith('chmod ') ||
      trimmed.startsWith('chown ')
    ) {
      return 'high';
    }

    // Medium risk operations (test suites, linters, compilers)
    if (
      trimmed.startsWith('npm test') ||
      trimmed.startsWith('pnpm test') ||
      trimmed.startsWith('yarn test') ||
      trimmed.startsWith('bun test') ||
      trimmed.startsWith('tsc') ||
      trimmed.startsWith('eslint') ||
      trimmed.startsWith('prettier') ||
      trimmed.startsWith('npm run build') ||
      trimmed.startsWith('pnpm run build')
    ) {
      return 'medium';
    }

    // Read-only / low risk operations (git status, echo, ls, dir, git diff)
    return 'low';
  }

  async runCommand(
    command: string,
    timeoutMs = 60000,
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: this.workspaceRoot,
        timeout: timeoutMs,
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });
      return { stdout, stderr, exitCode: 0 };
    } catch (err: any) {
      return {
        stdout: err.stdout || '',
        stderr: err.stderr || err.message,
        exitCode: err.code ?? 1,
      };
    }
  }
}
