import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { AgentTask, AuditLogEntry, UserSession } from '@web-ai-code-agent/shared';

export interface StorageData {
  sessions: UserSession[];
  tasks: AgentTask[];
  auditLogs: AuditLogEntry[];
}

export class LocalStorageDatabase {
  private dbPath: string;
  private data: StorageData = {
    sessions: [],
    tasks: [],
    auditLogs: [],
  };

  constructor(workspaceRoot: string) {
    this.dbPath = path.resolve(workspaceRoot, '.web-ai-agent-db.json');
  }

  async init(): Promise<void> {
    try {
      const raw = await fs.readFile(this.dbPath, 'utf-8');
      this.data = JSON.parse(raw);
    } catch {
      await this.save();
    }
  }

  private async save(): Promise<void> {
    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    await fs.writeFile(this.dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  async saveTask(task: AgentTask): Promise<void> {
    const idx = this.data.tasks.findIndex((t) => t.id === task.id);
    if (idx >= 0) {
      this.data.tasks[idx] = task;
    } else {
      this.data.tasks.push(task);
    }
    await this.save();
  }

  async getTask(taskId: string): Promise<AgentTask | null> {
    return this.data.tasks.find((t) => t.id === taskId) || null;
  }

  async logAudit(entry: AuditLogEntry): Promise<void> {
    this.data.auditLogs.push(entry);
    await this.save();
  }

  async getAuditLogs(taskId?: string): Promise<AuditLogEntry[]> {
    if (taskId) {
      return this.data.auditLogs.filter((log) => log.taskId === taskId);
    }
    return this.data.auditLogs;
  }
}
