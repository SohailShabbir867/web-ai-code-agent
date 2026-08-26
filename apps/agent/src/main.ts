import { MockWebAIProvider } from '@web-ai-code-agent/provider-sdk';
import { ChatGPTAdapter, DeepSeekAdapter, GeminiAdapter, ClaudeAdapter } from '@web-ai-code-agent/providers';
import { AgentOrchestrator } from './core/orchestrator.js';

export * from './core/orchestrator.js';
export * from './core/model-router.js';
export * from './safety/safety-engine.js';

async function main() {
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
}

if (process.env.NODE_ENV !== 'test') {
  main().catch(console.error);
}
