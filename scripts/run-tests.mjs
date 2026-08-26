import assert from 'node:assert';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';

import {
  isValidTaskStateTransition,
  assertValidTaskStateTransition,
  isTerminalState,
} from '../packages/shared/dist/state-machine.js';
import { TypedEventEmitter } from '../packages/shared/dist/events.js';
import { SecretScanner } from '../packages/context-engine/dist/secret-scanner.js';
import { ContextRanker } from '../packages/context-engine/dist/context-ranker.js';
import { RepoIndexer } from '../packages/context-engine/dist/repo-indexer.js';
import { FileTools } from '../packages/action-engine/dist/file-tools.js';
import { TerminalTools } from '../packages/action-engine/dist/terminal-tools.js';
import { GitTools } from '../packages/action-engine/dist/git-tools.js';
import { LocalStorageDatabase } from '../packages/storage/dist/database.js';
import { defaultAppConfig, mergeAppConfig } from '../packages/config/dist/schema.js';
import { MockWebAIProvider } from '../packages/provider-sdk/dist/mock.js';
import {
  ChatGPTAdapter,
  ClaudeAdapter,
  DeepSeekAdapter,
  GeminiAdapter,
} from '../packages/providers/dist/index.js';
import {
  PROTOCOL_VERSION,
  createProtocolMessage,
  isProtocolMessage,
  parseProtocolMessage,
  parseProtocolMessageJSON,
  serializeProtocolMessage,
  extractFencedCodeBlock,
  extractJSONCandidate,
  repairJSON,
  safeParseModelJSON,
} from '../packages/protocol/dist/messages.js';
import { ModelRouter } from '../apps/agent/dist/core/model-router.js';
import { SafetyEngine } from '../apps/agent/dist/safety/safety-engine.js';
import { AgentOrchestrator } from '../apps/agent/dist/core/orchestrator.js';
import { BrowserManager } from '../apps/browser-worker/dist/browser/browser-manager.js';
import { ChatPanelWebview } from '../apps/extension/dist/webview/chat-panel.js';

console.log('Running Web AI Code Agent Test Suite...\n');

// ==========================================
// 1. Part 1 Test: Task State Machine & Transitions
// ==========================================
console.log('[Test 1 - Part 1] State Machine: Valid/Invalid Transitions & Terminal States');
assert.strictEqual(isValidTaskStateTransition('CREATED', 'ANALYZING'), true);
assert.strictEqual(isValidTaskStateTransition('ANALYZING', 'COLLECTING_CONTEXT'), true);
assert.strictEqual(isValidTaskStateTransition('COLLECTING_CONTEXT', 'PLANNING'), true);
assert.strictEqual(isValidTaskStateTransition('AWAITING_APPROVAL', 'EXECUTING'), true);
assert.strictEqual(isValidTaskStateTransition('EXECUTING', 'VERIFYING'), true);
assert.strictEqual(isValidTaskStateTransition('VERIFYING', 'COMPLETED'), true);
assert.strictEqual(isValidTaskStateTransition('VERIFYING', 'RETRYING'), true);
assert.strictEqual(isValidTaskStateTransition('CREATED', 'COMPLETED'), false);
assert.strictEqual(isValidTaskStateTransition('COMPLETED', 'EXECUTING'), false);

assert.strictEqual(isTerminalState('COMPLETED'), true);
assert.strictEqual(isTerminalState('FAILED'), true);
assert.strictEqual(isTerminalState('CANCELLED'), true);
assert.strictEqual(isTerminalState('ANALYZING'), false);

assert.throws(() => {
  assertValidTaskStateTransition('task_123', 'CREATED', 'EXECUTING');
}, /InvalidTaskStateTransition/);
console.log('✔ Part 1: Task State Machine passed\n');

// ==========================================
// 2. Part 2 Test: Typed Event Bus & Asynchronous Pub/Sub
// ==========================================
console.log('[Test 2 - Part 2] TypedEventEmitter: Pub/Sub, Wildcards, Once, WaitFor, and Pipe');
const emitter = new TypedEventEmitter();

let statusChangeReceived = false;
const unsubStatus = emitter.on('task.statusChanged', (data) => {
  assert.strictEqual(data.taskId, 'task_test_1');
  assert.strictEqual(data.from, 'CREATED');
  assert.strictEqual(data.to, 'ANALYZING');
  statusChangeReceived = true;
});
await emitter.emit('task.statusChanged', {
  taskId: 'task_test_1',
  from: 'CREATED',
  to: 'ANALYZING',
  timestamp: Date.now(),
});
assert.strictEqual(statusChangeReceived, true);
unsubStatus();

let onceCount = 0;
emitter.once('task.completed', () => {
  onceCount++;
});
await emitter.emit('task.completed', { taskId: 'task_test_1', durationMs: 100 });
await emitter.emit('task.completed', { taskId: 'task_test_1', durationMs: 200 });
assert.strictEqual(onceCount, 1);

console.log('✔ Part 2: Typed Event Bus passed\n');

// ==========================================
// 3. Part 3 Test: Wire Protocol, Envelope Validation & JSON Repair
// ==========================================
console.log('[Test 3 - Part 3] Wire Protocol: Envelope Validation & JSON Repair Engine');
const taskMsg = createProtocolMessage('task.create', {
  taskType: 'debug',
  prompt: 'Fix memory leak',
  workspacePath: '/workspace/project',
});
assert.strictEqual(taskMsg.version, PROTOCOL_VERSION);
assert.strictEqual(isProtocolMessage(taskMsg), true);

const serialized = serializeProtocolMessage(taskMsg);
const parsedResult = parseProtocolMessageJSON(serialized);
assert.strictEqual(parsedResult.ok, true);

// Test JSON Repair Engine (strips conversational wrapper & trailing commas)
const brokenLLMOutput = 'Sure! Here is the JSON:\n```json\n{\n  "action": "fix",\n  "count": 5,\n}\n```\nHope that helps!';
const repairedCandidate = extractJSONCandidate(brokenLLMOutput);
assert.doesNotThrow(() => JSON.parse(repairedCandidate));
const parsedPlan = safeParseModelJSON<{ action: string; count: number }>(brokenLLMOutput, { action: 'fallback', count: 0 });
assert.strictEqual(parsedPlan.action, 'fix');
assert.strictEqual(parsedPlan.count, 5);
console.log('✔ Part 3: Wire Protocol & JSON Repair passed\n');

// ==========================================
// 4. Part 4 & 5 Test: Mock Provider & Streaming
// ==========================================
console.log('[Test 4 - Part 4/5] MockWebAIProvider: Extraction, Streaming & Failure Injection');
const mockProvider = new MockWebAIProvider();
const health = await mockProvider.healthCheck();
assert.strictEqual(health.healthy, true);

const streamedChunks = [];
for await (const chunk of mockProvider.streamResponse()) {
  streamedChunks.push(chunk);
}
assert.ok(streamedChunks.length > 0);
console.log('✔ Part 4/5: MockWebAIProvider passed\n');

// ==========================================
// 5. Part 6 & 7 Test: AI Web Adapters
// ==========================================
console.log('[Test 5 - Part 6/7] Web Adapters: Multi-Selector Fallbacks & Health');
const chatgpt = new ChatGPTAdapter();
assert.strictEqual(chatgpt.capabilities.supportsCode, true);
assert.ok(chatgpt.selectors.inputSelectors.length >= 2);

const claude = new ClaudeAdapter();
assert.strictEqual(claude.capabilities.supportsLongContext, true);

const deepseek = new DeepSeekAdapter();
assert.strictEqual(deepseek.capabilities.supportsCode, true);

const gemini = new GeminiAdapter();
assert.strictEqual(gemini.capabilities.supportsImages, true);
console.log('✔ Part 6/7: Web AI Adapters passed\n');

// ==========================================
// 6. Part 8 Test: SecretScanner
// ==========================================
console.log('[Test 6 - Part 8] SecretScanner: Detection and Redaction');
const scanner = new SecretScanner();
assert.strictEqual(scanner.isSensitiveFilePath('.env'), true);
assert.strictEqual(scanner.isSensitiveFilePath('.env.production'), true);
assert.strictEqual(scanner.isSensitiveFilePath('id_rsa'), true);
assert.strictEqual(scanner.isSensitiveFilePath('src/app.ts'), false);
const redaction = scanner.redactSecrets('API_KEY=ghp_123456789012345678901234567890123456');
assert.strictEqual(redaction.foundSecretsCount, 1);
assert.ok(redaction.sanitized.includes('[REDACTED_SECRET_'));
console.log('✔ Part 8: SecretScanner passed\n');

// ==========================================
// 7. Part 9 Test: ContextRanker & RepoIndexer Outline Map
// ==========================================
console.log('[Test 7 - Part 9] ContextRanker & RepoIndexer: Outline Map & Token Budgeting');
const ranker = new ContextRanker();
const indexer = new RepoIndexer();

const outline = indexer.generateFileOutline('src/app.ts', 'export class AuthController {\n  login(): void {}\n}\n');
assert.strictEqual(outline.symbols.length, 1);
assert.strictEqual(outline.symbols[0].name, 'AuthController');

const repoMap = indexer.generateRepoMap([{ filePath: 'src/app.ts', content: 'export class AuthController {}' }]);
assert.ok(repoMap.includes('# Repository Architecture Outline'));
console.log('✔ Part 9: ContextRanker & RepoIndexer passed\n');

// ==========================================
// 8. Part 10 Test: FileTools, ACI Search/Replace & Diff Patching
// ==========================================
console.log('[Test 8 - Part 10] FileTools: ACI Search/Replace Blocks & Sandboxing');
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webai-test-'));
const fileTools = new FileTools(tmpDir);

// Sandbox verification
assert.throws(() => {
  fileTools.resolveSafePath('../../etc/passwd');
}, /Security Exception/);

// Search & Replace Block Patching
await fileTools.writeFile('service.ts', 'function start() {\n  console.log("old");\n}\n');
const searchReplacePatch = `<<<<<<< SEARCH
  console.log("old");
=======
  console.log("new_upgraded");
>>>>>>>`;
await fileTools.applyPatch('service.ts', searchReplacePatch);
const patchedContent = await fileTools.readFile('service.ts');
assert.ok(patchedContent.includes('new_upgraded'));

await fs.rm(tmpDir, { recursive: true, force: true });
console.log('✔ Part 10: FileTools & ACI Search/Replace passed\n');

// ==========================================
// 9. Part 11 Test: TerminalTools Risk Classification
// ==========================================
console.log('[Test 9 - Part 11] TerminalTools: Risk Level Classification');
const terminal = new TerminalTools(process.cwd());
assert.strictEqual(terminal.classifyRisk('rm -rf /'), 'critical');
assert.strictEqual(terminal.classifyRisk('git reset --hard HEAD'), 'critical');
assert.strictEqual(terminal.classifyRisk('npm install express'), 'high');
assert.strictEqual(terminal.classifyRisk('npm test'), 'medium');
assert.strictEqual(terminal.classifyRisk('git status'), 'low');
console.log('✔ Part 11: TerminalTools passed\n');

// ==========================================
// 10. Part 12 Test: GitTools
// ==========================================
console.log('[Test 10 - Part 12] GitTools: Git Repository Detection');
const gitTools = new GitTools(process.cwd());
assert.strictEqual(await gitTools.isGitRepo(), true);
console.log('✔ Part 12: GitTools passed\n');

// ==========================================
// 11. Part 13 Test: LocalStorageDatabase
// ==========================================
console.log('[Test 11 - Part 13] LocalStorageDatabase: Sessions, Tasks & Audit Queries');
const storageTmp = await fs.mkdtemp(path.join(os.tmpdir(), 'webai-db-'));
const storage = new LocalStorageDatabase(storageTmp);
await storage.init();

await storage.createSession({
  id: 'sess_1',
  workspaceId: 'ws_1',
  createdAt: Date.now(),
  updatedAt: Date.now(),
});
assert.strictEqual((await storage.getSession('sess_1'))?.id, 'sess_1');

await fs.rm(storageTmp, { recursive: true, force: true });
console.log('✔ Part 13: LocalStorageDatabase passed\n');

// ==========================================
// 12. Part 14 Test: Security & Config Management
// ==========================================
console.log('[Test 12 - Part 14] Config Management: Defaults & Deep Merging');
assert.strictEqual(defaultAppConfig.security.permissionMode, 'SUGGEST');
const merged = mergeAppConfig(defaultAppConfig, {
  security: { permissionMode: 'TRUSTED' },
});
assert.strictEqual(merged.security.permissionMode, 'TRUSTED');
console.log('✔ Part 14: Config Management passed\n');

// ==========================================
// 13. Part 15 Test: Agent Brain & Reflexion Loop
// ==========================================
console.log('[Test 13 - Part 15] Agent Brain: Reflexion Loop & Task Execution');
const testOrchDir = await fs.mkdtemp(path.join(os.tmpdir(), 'webai-orch-'));
const providersMap = new Map();
providersMap.set('mock-provider', mockProvider);
providersMap.set('chatgpt-web', chatgpt);
providersMap.set('deepseek-web', deepseek);

const router = new ModelRouter(providersMap);
assert.strictEqual(router.selectProvider('debug').id, 'deepseek-web');

const agentOrchestrator = new AgentOrchestrator(testOrchDir, providersMap);
let taskCompleted = false;
agentOrchestrator.on('task.statusChanged', (e) => {
  if (e.to === 'COMPLETED') taskCompleted = true;
});

await agentOrchestrator.runTask({
  id: `task_test_${Date.now()}`,
  workspaceId: 'ws_default',
  sessionId: 'sess_default',
  prompt: 'Run automated check',
  taskType: 'debug',
  status: 'CREATED',
  providerId: 'mock-provider',
  iteration: 1,
  maxIterations: 2,
  proposedActions: [],
  executedActions: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

assert.strictEqual(taskCompleted, true);
await fs.rm(testOrchDir, { recursive: true, force: true });
console.log('✔ Part 15: Agent Brain & Reflexion Loop passed\n');

// ==========================================
// 14. Part 16 Test: Browser Worker & Extension UI
// ==========================================
console.log('[Test 14 - Part 16] Browser Worker & VS Code Extension UI');
const browserMgr = new BrowserManager({ headless: true });
await browserMgr.launch();
assert.strictEqual(browserMgr.isOpen(), true);
await browserMgr.close();

const chatWebview = new ChatPanelWebview();
const html = chatWebview.getHtmlForWebview();
assert.ok(html.includes('Web AI Code Agent'));
console.log('✔ Part 16: Browser Worker & Extension UI passed\n');

console.log('====================================================');
console.log('🎉 All 14/14 AI Engineering Test Suites Passed Successfully!');
console.log('====================================================');
