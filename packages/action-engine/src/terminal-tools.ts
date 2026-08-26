import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ActionRiskLevel } from '@web-ai-code-agent/shared';

const execAsync = promisify(exec);

export class TerminalTools {
  constructor(private workspaceRoot: string) {}

  classifyRisk(command: string): ActionRiskLevel {
    const trimmed = command.trim().toLowerCase();
    if (
      trimmed.startsWith('rm -rf') ||
      trimmed.startsWith('git reset --hard') ||
      trimmed.includes('format ') ||
      trimmed.includes('drop database')
    ) {
      return 'critical';
    }
    if (
      trimmed.startsWith('npm install') ||
      trimmed.startsWith('pnpm add') ||
      trimmed.startsWith('yarn add') ||
      trimmed.includes('migrate')
    ) {
      return 'high';
    }
    if (
      trimmed.startsWith('npm test') ||
      trimmed.startsWith('pnpm test') ||
      trimmed.startsWith('tsc') ||
      trimmed.startsWith('eslint')
    ) {
      return 'medium';
    }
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
      });
      return { stdout, stderr, exitCode: 0 };
    } catch (err: any) {
      return {
        stdout: err.stdout || '',
        stderr: err.stderr || err.message,
        exitCode: err.code || 1,
      };
    }
  }
}
