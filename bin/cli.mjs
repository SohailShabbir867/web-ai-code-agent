#!/usr/bin/env node

import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import * as path from 'node:path';

// Import monorepo modules
import { AgentOrchestrator, ModelRouter, SafetyEngine } from '../apps/agent/dist/main.js';
import { MockWebAIProvider } from '../packages/provider-sdk/dist/mock.js';
import { ChatGPTAdapter, ClaudeAdapter, DeepSeekAdapter, GeminiAdapter } from '../packages/providers/dist/index.js';
import { LocalStorageDatabase } from '../packages/storage/dist/database.js';
import { defaultAppConfig, mergeAppConfig } from '../packages/config/dist/schema.js';
import { BrowserManager } from '../apps/browser-worker/dist/browser/browser-manager.js';

// ANSI Color formatting
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
};

function printBanner() {
  console.log(`
${c.cyan}${c.bold}=============================================================
  🤖 Web AI Code Agent — Local Developer CLI
=============================================================${c.reset}
${c.gray}Local-first, privacy-preserving AI pair programming platform
Connected to: Mock, ChatGPT Web, DeepSeek Web, Claude Web, Gemini Web${c.reset}
`);
}

function initProviders() {
  const providers = new Map();
  providers.set('mock-provider', new MockWebAIProvider());
  providers.set('chatgpt-web', new ChatGPTAdapter());
  providers.set('deepseek-web', new DeepSeekAdapter());
  providers.set('claude-web', new ClaudeAdapter());
  providers.set('gemini-web', new GeminiAdapter());
  return providers;
}

async function runHealthCheck(providers) {
  console.log(`\n${c.bold}🔍 Running Provider Health Checks...${c.reset}\n`);
  for (const [id, provider] of providers.entries()) {
    try {
      const health = await provider.healthCheck();
      const statusIcon = health.healthy ? `${c.green}✔ READY${c.reset}` : `${c.yellow}⚠ WARNING${c.reset}`;
      console.log(`  • ${c.bold}${provider.name}${c.reset} [${c.cyan}${id}${c.reset}]: ${statusIcon}`);
      console.log(`    ${c.gray}Latency: ${health.latencyMs}ms | Auth: ${health.authenticated ? 'Yes' : 'No'} | ${health.message}${c.reset}`);
    } catch (err) {
      console.log(`  • ${c.bold}${provider.name}${c.reset}: ${c.red}✖ ERROR (${err.message})${c.reset}`);
    }
  }
  console.log('');
}

async function showHistory(workspaceRoot) {
  const db = new LocalStorageDatabase(workspaceRoot);
  await db.init();
  const tasks = await db.listTasks({ limit: 10 });
  const audits = await db.getAuditLogs({ limit: 10 });

  console.log(`\n${c.bold}📜 Recent Task History (${tasks.length} tasks):${c.reset}\n`);
  if (tasks.length === 0) {
    console.log(`  ${c.gray}No tasks executed yet.${c.reset}\n`);
  } else {
    for (const t of tasks) {
      const statusColor = t.status === 'COMPLETED' ? c.green : t.status === 'FAILED' ? c.red : c.yellow;
      console.log(`  [${t.id}] ${statusColor}${t.status}${c.reset} | ${c.cyan}${t.taskType}${c.reset} | "${t.prompt}"`);
      console.log(`    ${c.gray}Actions: ${t.executedActions?.length || 0} executed | Iterations: ${t.iteration}/${t.maxIterations}${c.reset}`);
    }
  }

  console.log(`\n${c.bold}🛡️ Recent Security Audit Logs (${audits.length} entries):${c.reset}\n`);
  if (audits.length === 0) {
    console.log(`  ${c.gray}No audit logs recorded yet.${c.reset}\n`);
  } else {
    for (const a of audits) {
      const riskColor = a.risk === 'critical' ? c.red : a.risk === 'high' ? c.yellow : c.green;
      console.log(`  • ${c.gray}${new Date(a.timestamp).toLocaleTimeString()}${c.reset} [${riskColor}${a.risk || 'info'}${c.reset}] ${a.event}`);
    }
  }
  console.log('');
}

async function executeTask(orchestrator, prompt, taskType = 'custom', preferredProvider = 'mock-provider') {
  const taskId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  console.log(`\n${c.bold}🚀 Starting Task:${c.reset} "${c.cyan}${prompt}${c.reset}" [Type: ${taskType}, Provider: ${preferredProvider}]\n`);

  orchestrator.on('task.statusChanged', (data) => {
    if (data.taskId === taskId) {
      console.log(`  ${c.magenta}▶ State:${c.reset} ${c.bold}${data.to}${c.reset}`);
    }
  });

  orchestrator.on('action.started', (data) => {
    if (data.taskId === taskId) {
      console.log(`    ${c.blue}⚡ Action:${c.reset} ${data.action.type} -> ${data.action.path || data.action.command || ''} (${c.yellow}${data.action.risk} risk${c.reset})`);
    }
  });

  orchestrator.on('action.completed', (data) => {
    if (data.taskId === taskId) {
      const icon = data.result.success ? `${c.green}✔` : `${c.red}✖`;
      console.log(`    ${icon} Finished in ${data.result.durationMs}ms${c.reset}`);
    }
  });

  orchestrator.on('task.completed', (data) => {
    if (data.taskId === taskId) {
      console.log(`\n${c.green}${c.bold}🎉 Task Completed Successfully in ${data.durationMs}ms!${c.reset}\n`);
    }
  });

  orchestrator.on('task.failed', (data) => {
    if (data.taskId === taskId) {
      console.log(`\n${c.red}${c.bold}✖ Task Failed: ${data.error}${c.reset}\n`);
    }
  });

  const task = {
    id: taskId,
    workspaceId: 'local_workspace',
    sessionId: `session_${Date.now()}`,
    prompt,
    taskType,
    status: 'CREATED',
    providerId: preferredProvider,
    iteration: 1,
    maxIterations: 3,
    proposedActions: [],
    executedActions: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  await orchestrator.runTask(task);
}

async function startInteractiveREPL(orchestrator, providers) {
  const rl = readline.createInterface({ input, output });

  console.log(`${c.green}Interactive REPL session ready.${c.reset}`);
  console.log(`${c.gray}Type a prompt to run, or type ':help', ':health', ':history', or ':exit'.${c.reset}\n`);

  let currentProvider = 'mock-provider';

  while (true) {
    try {
      const line = await rl.question(`${c.cyan}web-ai-agent (${currentProvider})>${c.reset} `);
      const trimmed = line.trim();

      if (!trimmed) continue;

      if (trimmed === ':exit' || trimmed === ':quit' || trimmed === 'exit') {
        console.log(`\n${c.gray}Goodbye!${c.reset}`);
        break;
      }

      if (trimmed === ':help') {
        console.log(`
${c.bold}Available Commands:${c.reset}
  :health          - Check health and readiness of Web AI providers
  :history         - Display recent task and audit history
  :provider <id>   - Switch active provider (mock-provider, chatgpt-web, deepseek-web, claude-web, gemini-web)
  :exit / :quit    - Exit the CLI
  <any text>       - Dispatch coding task to agent orchestrator
`);
        continue;
      }

      if (trimmed === ':health') {
        await runHealthCheck(providers);
        continue;
      }

      if (trimmed === ':history') {
        await showHistory(process.cwd());
        continue;
      }

      if (trimmed.startsWith(':provider ')) {
        const target = trimmed.replace(':provider ', '').trim();
        if (providers.has(target)) {
          currentProvider = target;
          console.log(`Active provider set to: ${c.bold}${currentProvider}${c.reset}\n`);
        } else {
          console.log(`${c.red}Unknown provider "${target}". Available: ${Array.from(providers.keys()).join(', ')}${c.reset}\n`);
        }
        continue;
      }

      // Execute prompt
      await executeTask(orchestrator, trimmed, 'custom', currentProvider);
    } catch (err) {
      console.error(`${c.red}Error:${c.reset}`, err.message);
    }
  }

  rl.close();
}

async function main() {
  printBanner();

  const workspaceRoot = process.cwd();
  const providers = initProviders();
  const orchestrator = new AgentOrchestrator(workspaceRoot, providers);

  const args = process.argv.slice(2);

  if (args.includes('--health') || args.includes('-h')) {
    await runHealthCheck(providers);
    return;
  }

  if (args.includes('--history')) {
    await showHistory(workspaceRoot);
    return;
  }

  // Check for inline prompt argument
  const promptArgIndex = args.findIndex((arg) => !arg.startsWith('-'));
  if (promptArgIndex >= 0) {
    const prompt = args.slice(promptArgIndex).join(' ');
    const providerFlagIdx = args.indexOf('--provider');
    const provider = providerFlagIdx >= 0 ? args[providerFlagIdx + 1] : 'mock-provider';
    await executeTask(orchestrator, prompt, 'custom', provider);
    return;
  }

  // Default: Start interactive session
  await startInteractiveREPL(orchestrator, providers);
}

main().catch((err) => {
  console.error(`\n${c.red}Fatal CLI Error:${c.reset}`, err);
  process.exit(1);
});
