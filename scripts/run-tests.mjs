import assert from 'node:assert';
import {
  isValidTaskStateTransition,
  assertValidTaskStateTransition,
  isTerminalState,
} from '../packages/shared/dist/state-machine.js';
import { TypedEventEmitter } from '../packages/shared/dist/events.js';
import { SecretScanner } from '../packages/context-engine/dist/secret-scanner.js';
import { TerminalTools } from '../packages/action-engine/dist/terminal-tools.js';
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
} from '../packages/protocol/dist/messages.js';

console.log('Running Web AI Code Agent Test Suite...\n');

// 1. Part 1 Test: Task State Machine & Transitions
console.log('[Test 1 - Part 1] State Machine: Valid/Invalid Transitions & Terminal States');
assert.strictEqual(isValidTaskStateTransition('CREATED', 'ANALYZING'), true);
assert.strictEqual(isValidTaskStateTransition('ANALYZING', 'COLLECTING_CONTEXT'), true);
assert.strictEqual(isValidTaskStateTransition('COLLECTING_CONTEXT', 'PLANNING'), true);
assert.strictEqual(isValidTaskStateTransition('AWAITING_APPROVAL', 'EXECUTING'), true);
assert.strictEqual(isValidTaskStateTransition('EXECUTING', 'VERIFYING'), true);
assert.strictEqual(isValidTaskStateTransition('VERIFYING', 'COMPLETED'), true);
assert.strictEqual(isValidTaskStateTransition('VERIFYING', 'RETRYING'), true);
assert.strictEqual(isValidTaskStateTransition('CREATED', 'COMPLETED'), false); // Invalid jump
assert.strictEqual(isValidTaskStateTransition('COMPLETED', 'EXECUTING'), false); // Terminal state cannot transition

assert.strictEqual(isTerminalState('COMPLETED'), true);
assert.strictEqual(isTerminalState('FAILED'), true);
assert.strictEqual(isTerminalState('CANCELLED'), true);
assert.strictEqual(isTerminalState('ANALYZING'), false);

// Assert helper throws on invalid transition
assert.throws(() => {
  assertValidTaskStateTransition('task_123', 'CREATED', 'EXECUTING');
}, /InvalidTaskStateTransition/);

console.log('✔ Part 1: Task State Machine passed\n');

// 2. Part 2 Test: Typed Event Bus & Asynchronous Pub/Sub
console.log('[Test 2 - Part 2] TypedEventEmitter: Pub/Sub, Wildcards, Once, WaitFor, and Pipe');
const emitter = new TypedEventEmitter();

// Test on() and emit()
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
assert.strictEqual(emitter.listenerCount('task.statusChanged'), 1);

// Test unsubscribe
unsubStatus();
assert.strictEqual(emitter.listenerCount('task.statusChanged'), 0);

// Test once()
let onceCount = 0;
emitter.once('task.completed', () => {
  onceCount++;
});
await emitter.emit('task.completed', { taskId: 'task_test_1', durationMs: 100 });
await emitter.emit('task.completed', { taskId: 'task_test_1', durationMs: 200 });
assert.strictEqual(onceCount, 1);

// Test onAny() wildcard
const capturedEvents = [];
const unsubAny = emitter.onAny((event, data) => {
  capturedEvents.push({ event, data });
});
await emitter.emit('provider.selected', { taskId: 'task_test_1', providerId: 'deepseek-web' });
assert.strictEqual(capturedEvents.length, 1);
assert.strictEqual(capturedEvents[0].event, 'provider.selected');
unsubAny();

// Test emitSerial() execution order
const executionOrder = [];
emitter.on('action.started', async () => {
  await new Promise((r) => setTimeout(r, 10));
  executionOrder.push(1);
});
emitter.on('action.started', async () => {
  executionOrder.push(2);
});
await emitter.emitSerial('action.started', {
  taskId: 'task_test_1',
  action: { id: 'act_1', type: 'file.read', risk: 'low', description: 'Read file' },
});
assert.deepStrictEqual(executionOrder, [1, 2]);

// Test waitFor()
const waitPromise = emitter.waitFor('task.failed', 1000, (d) => d.taskId === 'task_target');
setTimeout(() => {
  emitter.emit('task.failed', { taskId: 'other_task', error: 'Ignored error' });
  emitter.emit('task.failed', { taskId: 'task_target', error: 'Target failure' });
}, 20);
const failedResult = await waitPromise;
assert.strictEqual(failedResult.taskId, 'task_target');
assert.strictEqual(failedResult.error, 'Target failure');

// Test waitFor() timeout
await assert.rejects(
  () => emitter.waitFor('task.cancelled', 50),
  /Timed out waiting for event "task.cancelled"/
);

// Test pipe()
const secondaryEmitter = new TypedEventEmitter();
let piped = false;
secondaryEmitter.on('audit.logged', (data) => {
  assert.strictEqual(data.taskId, 'pipe_task');
  piped = true;
});
const unpipe = emitter.pipe(secondaryEmitter);
await emitter.emit('audit.logged', {
  taskId: 'pipe_task',
  event: 'diff.previewed',
  risk: 'low',
  timestamp: Date.now(),
});
assert.strictEqual(piped, true);
unpipe();

// Test error handler isolation
let caughtError = null;
emitter.setErrorHandler((err) => {
  caughtError = err;
});
emitter.on('verification.failed', () => {
  throw new Error('Listener crash test');
});
await emitter.emit('verification.failed', {
  taskId: 'task_err',
  result: { passed: false, summary: 'Failed' },
});
assert.ok(caughtError !== null);
assert.strictEqual(caughtError.message, 'Listener crash test');

// Test removeAllListeners()
emitter.removeAllListeners();
assert.strictEqual(emitter.listenerCount(), 0);

console.log('✔ Part 2: Typed Event Bus & Asynchronous Pub/Sub passed\n');

// 3. Part 3 Test: Versioned Wire Protocol & Message Serialization
console.log('[Test 3 - Part 3] Wire Protocol: Envelope Validation, JSON Parsing & Codeblock Extractors');
const taskMsg = createProtocolMessage('task.create', {
  taskType: 'debug',
  prompt: 'Fix memory leak',
  workspacePath: '/workspace/project',
});
assert.strictEqual(taskMsg.version, PROTOCOL_VERSION);
assert.strictEqual(taskMsg.type, 'task.create');
assert.strictEqual(isProtocolMessage(taskMsg), true);

const serialized = serializeProtocolMessage(taskMsg);
const parsedResult = parseProtocolMessageJSON(serialized);
assert.strictEqual(parsedResult.ok, true);
if (parsedResult.ok) {
  assert.strictEqual(parsedResult.message.type, 'task.create');
  assert.strictEqual(parsedResult.message.payload.prompt, 'Fix memory leak');
}

// Test malformed payload rejection
const badMsg = { version: 1, type: 'task.create', requestId: '123', timestamp: new Date().toISOString(), payload: {} };
const badParse = parseProtocolMessage(badMsg);
assert.strictEqual(badParse.ok, false);
assert.strictEqual(badParse.code, 'INVALID_PAYLOAD');

// Test codeblock extractors
const markdownRaw = 'Here is the plan:\n```json\n{\n  "action": "fix"\n}\n```\nDone.';
assert.strictEqual(extractJSONCandidate(markdownRaw), '{\n  "action": "fix"\n}');
console.log('✔ Part 3: Versioned Wire Protocol & Message Serialization passed\n');

// 4. Part 4 & 5 Test: MockWebAIProvider
console.log('[Test 4 - Part 4/5] MockWebAIProvider: Extraction, Streaming & Health');
const mockProvider = new MockWebAIProvider();
const health = await mockProvider.healthCheck();
assert.strictEqual(health.healthy, true);
const response = await mockProvider.extractResponse();
assert.strictEqual(response.finished, true);
assert.ok(response.rawText.includes('Mock automated resolution'));

// Test streaming generator
const streamedChunks = [];
for await (const chunk of mockProvider.streamResponse()) {
  streamedChunks.push(chunk);
}
assert.ok(streamedChunks.length > 0);
console.log('✔ Part 4/5: MockWebAIProvider passed\n');

// 5. Part 6 & 7 Test: AI Web Adapters (ChatGPT, Claude, DeepSeek, Gemini)
console.log('[Test 5 - Part 6/7] Web Adapters: Capabilities, Fallback Selectors & Health');
const chatgpt = new ChatGPTAdapter();
assert.strictEqual(chatgpt.capabilities.supportsCode, true);
assert.ok(chatgpt.selectors.inputSelectors.length >= 2);
assert.ok(chatgpt.selectors.submitButtonSelectors.length >= 2);

const claude = new ClaudeAdapter();
assert.strictEqual(claude.capabilities.supportsLongContext, true);
assert.ok(claude.selectors.inputSelectors.length >= 2);

const deepseek = new DeepSeekAdapter();
assert.strictEqual(deepseek.capabilities.supportsCode, true);
assert.ok(deepseek.selectors.inputSelectors.length >= 2);

const gemini = new GeminiAdapter();
assert.strictEqual(gemini.capabilities.supportsImages, true);
assert.ok(gemini.selectors.inputSelectors.length >= 2);

console.log('✔ Part 6/7: Web AI Adapters (ChatGPT, Claude, DeepSeek, Gemini) passed\n');

// 6. Part 8 Test: SecretScanner
console.log('[Test 6 - Part 8] SecretScanner: detection and redaction');
const scanner = new SecretScanner();
assert.strictEqual(scanner.isSensitiveFilePath('.env'), true);
assert.strictEqual(scanner.isSensitiveFilePath('id_rsa'), true);
assert.strictEqual(scanner.isSensitiveFilePath('src/app.ts'), false);
const redaction = scanner.redactSecrets('API_KEY=ghp_123456789012345678901234567890123456');
assert.strictEqual(redaction.foundSecretsCount, 1);
assert.ok(redaction.sanitized.includes('[REDACTED_SECRET_'));
console.log('✔ Part 8: SecretScanner passed\n');

// 7. Part 11 Test: TerminalTools Risk Classification
console.log('[Test 7 - Part 11] TerminalTools: Risk Level Classification');
const terminal = new TerminalTools(process.cwd());
assert.strictEqual(terminal.classifyRisk('rm -rf /'), 'critical');
assert.strictEqual(terminal.classifyRisk('npm install express'), 'high');
assert.strictEqual(terminal.classifyRisk('npm test'), 'medium');
assert.strictEqual(terminal.classifyRisk('git status'), 'low');
console.log('✔ Part 11: TerminalTools passed\n');

console.log('All tests passed successfully! (7/7 test suites passed)');
