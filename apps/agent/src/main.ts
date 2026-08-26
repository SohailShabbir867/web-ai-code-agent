import { fileURLToPath } from 'node:url';
import { MockWebAIProvider } from '@web-ai-code-agent/provider-sdk';
import { ChatGPTAdapter, DeepSeekAdapter, GeminiAdapter, ClaudeAdapter } from '@web-ai-code-agent/providers';
import { AgentOrchestrator } from './core/orchestrator.js';

export * from './core/orchestrator.js';
export * from './core/model-router.js';
export * from './safety/safety-engine.js';

export async function startAgentDaemon(): Promise<AgentOrchestrator> {
  console.log('[Agent Brain] Starting Web AI Code Agent daemon...');
  const providers = new Map();
  providers.set('mock-provider', new MockWebAIProvider());
  providers.set('chatgpt-web', new ChatGPTAdapter());
  providers.set('deepseek-web', new DeepSeekAdapter());
  providers.set('gemini-web', new GeminiAdapter());
  providers.set('claude-web', new ClaudeAdapter());

  const orchestrator = new AgentOrchestrator(process.cwd(), providers);
  console.log('[Agent Brain] Core orchestrator initialized successfully with providers:');
  for (const name of providers.keys()) {
    console.log(` - ${name}`);
  }
  return orchestrator;
}

// Only run automatically if executed directly as entrypoint
const isDirectEntry = process.argv[1] && (
  fileURLToPath(import.meta.url) === process.argv[1] ||
  process.argv[1].endsWith('apps/agent/dist/main.js') ||
  process.argv[1].endsWith('apps\\agent\\dist\\main.js')
);

if (isDirectEntry && process.env.NODE_ENV !== 'test') {
  startAgentDaemon().catch(console.error);
}
