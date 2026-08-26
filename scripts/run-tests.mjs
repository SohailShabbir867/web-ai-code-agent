import assert from 'node:assert';
import { SecretScanner } from '../packages/context-engine/dist/secret-scanner.js';
import { TerminalTools } from '../packages/action-engine/dist/terminal-tools.js';
import { MockWebAIProvider } from '../packages/provider-sdk/dist/mock.js';
import { ChatGPTAdapter } from '../packages/providers/dist/chatgpt.js';

console.log('Running Web AI Code Agent Test Suite...\n');

// 1. Test SecretScanner
console.log('[Test 1] SecretScanner: detection and redaction');
const scanner = new SecretScanner();
assert.strictEqual(scanner.isSensitiveFilePath('.env'), true);
assert.strictEqual(scanner.isSensitiveFilePath('id_rsa'), true);
assert.strictEqual(scanner.isSensitiveFilePath('src/app.ts'), false);
const redaction = scanner.redactSecrets('API_KEY=ghp_123456789012345678901234567890123456');
assert.strictEqual(redaction.foundSecretsCount, 1);
assert.ok(redaction.sanitized.includes('[REDACTED_SECRET_'));
console.log('✔ SecretScanner passed\n');

// 2. Test TerminalTools Risk Classification
console.log('[Test 2] TerminalTools: Risk Level Classification');
const terminal = new TerminalTools(process.cwd());
assert.strictEqual(terminal.classifyRisk('rm -rf /'), 'critical');
assert.strictEqual(terminal.classifyRisk('npm install express'), 'high');
assert.strictEqual(terminal.classifyRisk('npm test'), 'medium');
assert.strictEqual(terminal.classifyRisk('git status'), 'low');
console.log('✔ TerminalTools passed\n');

// 3. Test MockWebAIProvider
console.log('[Test 3] MockWebAIProvider: Extraction and Health');
const mockProvider = new MockWebAIProvider();
const health = await mockProvider.healthCheck();
assert.strictEqual(health.healthy, true);
const response = await mockProvider.extractResponse();
assert.strictEqual(response.finished, true);
assert.ok(response.rawText.includes('Mock automated resolution'));
console.log('✔ MockWebAIProvider passed\n');

// 4. Test ChatGPTAdapter
console.log('[Test 4] ChatGPTAdapter: Capabilities and Selectors');
const gpt = new ChatGPTAdapter();
assert.strictEqual(gpt.capabilities.supportsCode, true);
assert.ok(gpt.selectors.inputSelector.includes('prompt-textarea'));
console.log('✔ ChatGPTAdapter passed\n');

console.log('All tests passed successfully! (4/4 test suites passed)');
