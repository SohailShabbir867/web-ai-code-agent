import assert from 'node:assert';
import {
  isValidTaskStateTransition,
  assertValidTaskStateTransition,
  isTerminalState,
} from '../packages/shared/dist/state-machine.js';
import { SecretScanner } from '../packages/context-engine/dist/secret-scanner.js';
import { TerminalTools } from '../packages/action-engine/dist/terminal-tools.js';
import { MockWebAIProvider } from '../packages/provider-sdk/dist/mock.js';
import { ChatGPTAdapter } from '../packages/providers/dist/chatgpt.js';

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

// 2. Part 8 Test: SecretScanner
console.log('[Test 2 - Part 8] SecretScanner: detection and redaction');
const scanner = new SecretScanner();
assert.strictEqual(scanner.isSensitiveFilePath('.env'), true);
assert.strictEqual(scanner.isSensitiveFilePath('id_rsa'), true);
assert.strictEqual(scanner.isSensitiveFilePath('src/app.ts'), false);
const redaction = scanner.redactSecrets('API_KEY=ghp_123456789012345678901234567890123456');
assert.strictEqual(redaction.foundSecretsCount, 1);
assert.ok(redaction.sanitized.includes('[REDACTED_SECRET_'));
console.log('✔ Part 8: SecretScanner passed\n');

// 3. Part 11 Test: TerminalTools Risk Classification
console.log('[Test 3 - Part 11] TerminalTools: Risk Level Classification');
const terminal = new TerminalTools(process.cwd());
assert.strictEqual(terminal.classifyRisk('rm -rf /'), 'critical');
assert.strictEqual(terminal.classifyRisk('npm install express'), 'high');
assert.strictEqual(terminal.classifyRisk('npm test'), 'medium');
assert.strictEqual(terminal.classifyRisk('git status'), 'low');
console.log('✔ Part 11: TerminalTools passed\n');

// 4. Part 4 & 5 Test: MockWebAIProvider
console.log('[Test 4 - Part 4/5] MockWebAIProvider: Extraction and Health');
const mockProvider = new MockWebAIProvider();
const health = await mockProvider.healthCheck();
assert.strictEqual(health.healthy, true);
const response = await mockProvider.extractResponse();
assert.strictEqual(response.finished, true);
assert.ok(response.rawText.includes('Mock automated resolution'));
console.log('✔ Part 4/5: MockWebAIProvider passed\n');

// 5. Part 6 Test: ChatGPTAdapter
console.log('[Test 5 - Part 6] ChatGPTAdapter: Capabilities and Selectors');
const gpt = new ChatGPTAdapter();
assert.strictEqual(gpt.capabilities.supportsCode, true);
assert.ok(gpt.selectors.inputSelector.includes('prompt-textarea'));
console.log('✔ Part 6: ChatGPTAdapter passed\n');

console.log('All tests passed successfully! (5/5 test suites passed)');
