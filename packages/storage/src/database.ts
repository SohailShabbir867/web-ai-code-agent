import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { AgentTask, AuditLogEntry, UserSession, ActionRiskLevel, TaskStatus, TaskType } from '@web-ai-code-agent/shared';

export interface StorageData {
  sessions: UserSession[];
  tasks: AgentTask[];
  auditLogs: AuditLogEntry[];
}

export interface TaskQueryFilter {
  status?: TaskStatus;
  taskType?: TaskType;
  sessionId?: string;
  limit?: number;
}

export interface AuditQueryFilter {
  taskId?: string;
  minRisk?: ActionRiskLevel;
  limit?: number;
}

export class LocalStorageDatabase {
  private dbPath: string;
  private data: StorageData = {
    sessions: [],
    tasks: [],
    auditLogs: [],
  };
  private saveQueue: Promise<void> = Promise.resolve();
  private saveCounter = 0;

  constructor(workspaceRoot: string) {
    this.dbPath = path.resolve(workspaceRoot, '.web-ai-agent-db.json');
  }

  async init(): Promise<void> {
    try {
      const raw = await fs.readFile(this.dbPath, 'utf-8');
      const parsed = JSON.parse(raw);
      this.data = {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    } catch (err: any) {
      // Only initialize a fresh database when the file doesn't exist yet.
      // Any other error (corrupted JSON, permission denied, etc.) is re-thrown
      // to prevent silently overwriting the user's data.
      if (err?.code === 'ENOENT') {
        await this.save();
      } else {
        throw err;
      }
    }
  }

  private async save(): Promise<void> {
    // Chain saves sequentially through a promise queue so concurrent callers
    // never race on the same temp file or interleave writes.
    this.saveQueue = this.saveQueue.then(async () => {
      const dir = path.dirname(this.dbPath);
      await fs.mkdir(dir, { recursive: true });

      // Use a monotonic counter + random suffix to guarantee unique temp filenames
      const uniqueId = `${Date.now()}_${++this.saveCounter}_${Math.random().toString(36).substring(2, 6)}`;
      const tempFile = `${this.dbPath}.${uniqueId}.tmp`;
      try {
        await fs.writeFile(tempFile, JSON.stringify(this.data, null, 2), 'utf-8');
        await fs.rename(tempFile, this.dbPath);
      } catch (err) {
        await fs.rm(tempFile, { force: true }).catch(() => {});
        throw err;
      }
    });

    return this.saveQueue;
  }

  // Session Operations
  async createSession(session: UserSession): Promise<void> {
    this.data.sessions.push(session);
    await this.save();
  }

  async getSession(sessionId: string): Promise<UserSession | null> {
    return this.data.sessions.find((s) => s.id === sessionId) || null;
  }

  async listSessions(): Promise<UserSession[]> {
    return [...this.data.sessions];
  }

  // Task Operations
  async saveTask(task: AgentTask): Promise<void> {
    const idx = this.data.tasks.findIndex((t) => t.id === task.id);
    if (idx >= 0) {
      this.data.tasks[idx] = { ...task, updatedAt: Date.now() };
    } else {
      this.data.tasks.push({ ...task, updatedAt: Date.now() });
    }
    await this.save();
  }

  async getTask(taskId: string): Promise<AgentTask | null> {
    return this.data.tasks.find((t) => t.id === taskId) || null;
  }

  async listTasks(filter: TaskQueryFilter = {}): Promise<AgentTask[]> {
    let result = [...this.data.tasks];
    if (filter.status) {
      result = result.filter((t) => t.status === filter.status);
    }
    if (filter.taskType) {
      result = result.filter((t) => t.taskType === filter.taskType);
    }
    if (filter.sessionId) {
      result = result.filter((t) => t.sessionId === filter.sessionId);
    }
    if (filter.limit && filter.limit > 0) {
      result = result.slice(-filter.limit);
    }
    return result;
  }

  // Audit Operations
  async logAudit(entry: AuditLogEntry): Promise<void> {
    this.data.auditLogs.push(entry);
    await this.save();
  }

  async getAuditLogs(filter: AuditQueryFilter = {}): Promise<AuditLogEntry[]> {
    let result = [...this.data.auditLogs];
    if (filter.taskId) {
      result = result.filter((log) => log.taskId === filter.taskId);
    }
    if (filter.minRisk) {
      const riskRank: Record<ActionRiskLevel, number> = { low: 1, medium: 2, high: 3, critical: 4 };
      const minRank = riskRank[filter.minRisk] || 1;
      result = result.filter((log) => (log.risk ? (riskRank[log.risk] || 0) >= minRank : false));
    }
    if (filter.limit && filter.limit > 0) {
      result = result.slice(-filter.limit);
    }
    return result;
  }
}
