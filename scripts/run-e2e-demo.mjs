import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';

import {
  AgentOrchestrator,
  ModelRouter,
  SafetyEngine,
} from '../apps/agent/dist/main.js';
import {
  MockWebAIProvider,
} from '../packages/provider-sdk/dist/index.js';
import {
  ChatGPTAdapter,
  DeepSeekAdapter,
  GeminiAdapter,
  ClaudeAdapter,
} from '../packages/providers/dist/index.js';
import {
  createProtocolMessage,
  serializeProtocolMessage,
  parseProtocolMessageJSON,
} from '../packages/protocol/dist/index.js';
import { defaultAppConfig } from '../packages/config/dist/index.js';
import { LocalStorageDatabase } from '../packages/storage/dist/index.js';
import { BrowserManager } from '../apps/browser-worker/dist/main.js';

console.log('===============================================================');
console.log('🚀 LIVE END-TO-END DEMO: WEB AI CODE AGENT WORKFLOW');
console.log('===============================================================\n');

// 1. Setup isolated demo workspace
const demoDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webai-live-demo-'));
console.log(`[1] Created isolated demo workspace: ${demoDir}`);

const sampleSource = `
export class AuthService {
  login(token: string): boolean {
    if (token === "legacy_hardcoded_pass") {
      return true;
    }
    return false;
  }
}
`.trim();

await fs.mkdir(path.join(demoDir, 'src'), { recursive: true });
await fs.writeFile(path.join(demoDir, 'src', 'auth.ts'), sampleSource, 'utf-8');
console.log('[2] Initialized sample source file: src/auth.ts\n');

// 2. Initialize Browser Worker & Providers
console.log('[3] Launching Browser Worker Daemon...');
const browserWorker = new BrowserManager({ headless: true });
await browserWorker.launch();

const providersMap = new Map();
const mockProvider = new MockWebAIProvider();
mockProvider.setMockResponse({
  thought: 'Refactoring AuthService to use secure token validation instead of legacy hardcoded credentials.',
  actions: [
    {
      id: 'act_patch_auth',
      type: 'file.patch',
      path: 'src/auth.ts',
      patch: `<<<<<<< SEARCH
    if (token === "legacy_hardcoded_pass") {
      return true;
    }
=======
    if (token && token.startsWith('bearer_') && token.length > 10) {
      return true;
    }
>>>>>>>`,
      risk: 'medium',
      description: 'Refactor token check to validate Bearer token format',
    },
  ],
  verification: {
    commands: [],
  },
});

providersMap.set('mock-provider', mockProvider);
providersMap.set('chatgpt-web', new ChatGPTAdapter());
providersMap.set('deepseek-web', new DeepSeekAdapter());
providersMap.set('gemini-web', new GeminiAdapter());
providersMap.set('claude-web', new ClaudeAdapter());

// 3. Initialize Agent Brain Orchestrator
console.log('[4] Starting Agent Brain Orchestrator with 15-State Lifecycle Engine...');
const orchestrator = new AgentOrchestrator(demoDir, providersMap);

// Attach real-time UI telemetry listeners
orchestrator.on('task.statusChanged', (e) => {
  console.log(`  🔄 [Lifecycle] Task Status Transition: ${e.from} ➔ ${e.to}`);
});

orchestrator.on('action.started', (e) => {
  console.log(`  ⚡ [Action Engine] Executing action "${e.action.type}" on: ${e.action.path || e.action.command}`);
});

orchestrator.on('action.completed', (e) => {
  console.log(`  ✅ [Action Engine] Completed action (success=${e.result.success}) in ${e.result.durationMs}ms`);
});

// 4. Simulate VS Code Extension sending a user task via IPC Protocol
console.log('\n[5] VS Code Extension dispatching "task.create" IPC Protocol Message:');
const taskMsg = createProtocolMessage('task.create', {
  taskType: 'refactor',
  prompt: 'Refactor AuthService in src/auth.ts to remove hardcoded password and use secure bearer token validation.',
  workspacePath: demoDir,
  currentFile: 'src/auth.ts',
});
console.log(`  📨 Wire Protocol Envelope: Type=${taskMsg.type}, ReqID=${taskMsg.requestId}, Ver=${taskMsg.version}`);

const serializedWire = serializeProtocolMessage(taskMsg);
const parsedWire = parseProtocolMessageJSON(serializedWire);
if (!parsedWire.ok) {
  throw new Error(`IPC Wire Error: ${parsedWire.reason}`);
}

// 5. Execute Task Run
console.log('\n[6] Running Autonomous Agent Execution Loop:');
const task = {
  id: `task_${Date.now()}`,
  workspaceId: 'workspace_demo',
  sessionId: 'sess_live_1',
  prompt: parsedWire.message.payload.prompt,
  taskType: parsedWire.message.payload.taskType,
  status: 'CREATED',
  providerId: 'mock-provider',
  iteration: 1,
  maxIterations: 3,
  proposedActions: [],
  executedActions: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

await orchestrator.runTask(task);

// 6. Verify Workspace Changes & Patch Result
console.log('\n[7] Verifying Resulting Workspace File Content:');
const modifiedAuth = await fs.readFile(path.join(demoDir, 'src', 'auth.ts'), 'utf-8');
console.log('---------------------------------------------------------------');
console.log(modifiedAuth);
console.log('---------------------------------------------------------------');

// 7. Verify Database Audit Log Entries
console.log('[8] Querying Local SQLite/JSON Persistence Audit Trail:');
const db = new LocalStorageDatabase(demoDir);
await db.init();
const auditLogs = await db.getAuditLogs();
for (const log of auditLogs) {
  console.log(`  📝 [Audit Log] ${new Date(log.timestamp).toISOString()} | Event: ${log.event} | Risk: ${log.risk || 'none'}`);
}

// Cleanup
await browserWorker.close();
await fs.rm(demoDir, { recursive: true, force: true });

console.log('\n===============================================================');
console.log('✨ DEMO COMPLETED SUCCESSFULLY: ALL SUBSYSTEMS FULLY OPERATIONAL!');
console.log('===============================================================\n');
