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
      const authIcon = health.authenticated ? `${c.green}Yes${c.reset}` : `${c.gray}No${c.reset}`;
      console.log(`  • ${c.bold}${provider.name}${c.reset} [${c.cyan}${id}${c.reset}]: ${statusIcon}`);
      console.log(`    ${c.gray}Latency: ${health.latencyMs}ms | Auth: ${authIcon} | ${health.message}${c.reset}`);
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

  console.log(`\n${c.bold}🛡️  Recent Security Audit Logs (${audits.length} entries):${c.reset}\n`);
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

// ---------------------------------------------------------------------------
// Spinner — shows animated dots while waiting for AI response
// ---------------------------------------------------------------------------
let _spinnerInterval = null;
let _spinnerLabel = '';
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
let _spinnerIdx = 0;

function startSpinner(label = 'Thinking') {
  _spinnerLabel = label;
  _spinnerIdx = 0;
  if (_spinnerInterval) clearInterval(_spinnerInterval);
  _spinnerInterval = setInterval(() => {
    const frame = SPINNER_FRAMES[_spinnerIdx % SPINNER_FRAMES.length];
    process.stdout.write(`\r${c.cyan}${frame}${c.reset} ${c.gray}${_spinnerLabel}...${c.reset}   `);
    _spinnerIdx++;
  }, 80);
}

function stopSpinner() {
  if (_spinnerInterval) {
    clearInterval(_spinnerInterval);
    _spinnerInterval = null;
    process.stdout.write('\r' + ' '.repeat(60) + '\r'); // clear the spinner line
  }
}

// Track open browser contexts for graceful shutdown
const openBrowserContexts = [];

// ---------------------------------------------------------------------------
// executeTask — runs one agent task with listener cleanup + spinner
// ---------------------------------------------------------------------------
async function executeTask(orchestrator, providers, prompt, taskType = 'custom', preferredProvider = 'mock-provider') {
  const taskId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  console.log(`\n${c.bold}🚀 Starting Task:${c.reset} "${c.cyan}${prompt}${c.reset}" [Provider: ${c.yellow}${preferredProvider}${c.reset}]\n`);

  // Collect unsubscribe functions — prevents MaxListeners leak across tasks
  const unsubs = [];

  unsubs.push(orchestrator.on('task.statusChanged', (data) => {
    if (data.taskId === taskId) {
      process.stdout.write(`\r${c.magenta}▶${c.reset} ${c.bold}${data.to.padEnd(25)}${c.reset}\n`);
    }
  }));

  unsubs.push(orchestrator.on('task.response', (data) => {
    if (data.taskId === taskId && data.summary) {
      stopSpinner();
      const tokenEst = Math.round(data.summary.length / 4);
      console.log(`\n${c.cyan}${c.bold}💬 Response from ${preferredProvider}:${c.reset} ${c.gray}(~${tokenEst} tokens)${c.reset}\n`);
      console.log(data.summary);
      console.log('');
    }
  }));

  unsubs.push(orchestrator.on('action.started', (data) => {
    if (data.taskId === taskId) {
      stopSpinner();
      console.log(`    ${c.blue}⚡ Action:${c.reset} ${data.action.type} -> ${data.action.path || data.action.command || ''} (${c.yellow}${data.action.risk} risk${c.reset})`);
    }
  }));

  unsubs.push(orchestrator.on('action.completed', (data) => {
    if (data.taskId === taskId) {
      const icon = data.result.success ? `${c.green}✔` : `${c.red}✖`;
      console.log(`    ${icon} Finished in ${data.result.durationMs}ms${c.reset}`);
    }
  }));

  unsubs.push(orchestrator.on('task.retrying', (data) => {
    if (data.taskId === taskId) {
      stopSpinner();
      console.log(`\n${c.yellow}🔄 Retrying — Attempt ${data.iteration}/${data.maxIterations}${c.reset}`);
      if (data.previousError) {
        const brief = data.previousError.substring(0, 120);
        console.log(`  ${c.gray}Error: ${brief}${data.previousError.length > 120 ? '...' : ''}${c.reset}`);
      }
      startSpinner('Thinking');
    }
  }));

  unsubs.push(orchestrator.on('task.completed', (data) => {
    if (data.taskId === taskId) {
      stopSpinner();
      console.log(`\n${c.green}${c.bold}🎉 Task Completed in ${data.durationMs}ms!${c.reset}\n`);
    }
  }));

  unsubs.push(orchestrator.on('task.failed', (data) => {
    if (data.taskId === taskId) {
      stopSpinner();
      console.log(`\n${c.red}${c.bold}✖ Task Failed: ${data.error}${c.reset}\n`);
    }
  }));

  // Auto-launch browser if provider has no active page
  if (preferredProvider !== 'mock-provider' && providers) {
    const provider = providers.get(preferredProvider);
    if (provider && typeof provider.getPage === 'function' && !provider.getPage()) {
      console.log(`\n${c.cyan}🌐 Launching browser session for ${provider.name}...${c.reset}`);
      console.log(`${c.gray}  (If no browser opens, run 'login ${preferredProvider}' first)${c.reset}`);
      try {
        const browserManager = new BrowserManager();
        const { context, page } = await browserManager.openSessionForProvider(preferredProvider, provider.selectors.baseUrl, false);
        if (context) openBrowserContexts.push(context);
        provider.setPage(page);
        console.log(`${c.green}✔ Browser connected! Sending prompt to ${provider.name}...${c.reset}\n`);
      } catch (err) {
        console.log(`${c.yellow}⚠ Browser launch failed: ${err.message}${c.reset}`);
        console.log(`${c.gray}  Tip: Run 'login ${preferredProvider}' to authenticate first, then retry.${c.reset}\n`);
      }
    }
  }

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

  startSpinner(preferredProvider === 'mock-provider' ? 'Processing' : `Waiting for ${preferredProvider}`);

  try {
    await orchestrator.runTask(task);
  } finally {
    stopSpinner();
    // Unsubscribe ALL listeners — prevents cross-task listener pollution
    for (const unsub of unsubs) {
      if (typeof unsub === 'function') unsub();
    }
  }
}

async function runLoginFlow(providerId, providers, rl) {
  if (providerId === 'mock-provider') {
    console.log(`\n${c.yellow}The mock provider is active. Please select a Web AI provider to log in:${c.reset}`);
    console.log(`  1. chatgpt-web   (ChatGPT)`);
    console.log(`  2. deepseek-web  (DeepSeek)`);
    console.log(`  3. claude-web    (Claude)`);
    console.log(`  4. gemini-web    (Gemini)\n`);
    const choice = await rl.question(`${c.cyan}Enter provider ID or number [default: chatgpt-web]:${c.reset} `);
    const mapped = { '1': 'chatgpt-web', '2': 'deepseek-web', '3': 'claude-web', '4': 'gemini-web' }[choice.trim()] || choice.trim() || 'chatgpt-web';
    return runLoginFlow(mapped, providers, rl);
  }

  const provider = providers.get(providerId);
  if (!provider) {
    console.log(`\n${c.red}Unknown provider "${providerId}". Available: ${Array.from(providers.keys()).join(', ')}${c.reset}\n`);
    return providerId;
  }

  const url = provider.selectors?.baseUrl || 'https://chatgpt.com';
  console.log(`\n${c.cyan}${c.bold}=============================================================${c.reset}`);
  console.log(`  🔑 Authenticating with ${c.bold}${provider.name}${c.reset} [${c.cyan}${providerId}${c.reset}]`);
  console.log(`${c.cyan}${c.bold}=============================================================${c.reset}`);
  console.log(`\n  1. Launching browser to: ${c.blue}${c.bold}${url}${c.reset}`);
  console.log(`  2. Profile storage: ${c.gray}~/.web-ai-code-agent/profiles/${providerId}${c.reset}`);
  console.log(`  3. Log in with your normal account in the opened window.`);
  console.log(`\n${c.yellow}👉 When login is finished and you see the chat box, press [Enter] here.${c.reset}\n`);

  let browserLaunched = false;
  try {
    const browserManager = new BrowserManager();
    const { context, page } = await browserManager.openSessionForProvider(providerId, url, false);
    if (context) openBrowserContexts.push(context);
    if (typeof provider.setPage === 'function') {
      provider.setPage(page);
    }
    browserLaunched = true;
  } catch (err) {
    console.log(`${c.yellow}⚠ Automated browser launch failed: ${err.message}${c.reset}`);
    console.log(`${c.gray}  You can manually open ${url} in Chrome, log in, then press Enter below.${c.reset}\n`);
  }

  if (rl) {
    await rl.question(`${c.gray}Press [Enter] when login is complete in the browser to continue...${c.reset} `);
  }

  if (!browserLaunched) {
    // Browser didn't launch — keep provider without a page; user may have logged in manually
    console.log(`\n${c.yellow}⚠ No browser session attached. Provider is set but tasks may fail until browser is launched.${c.reset}`);
    console.log(`${c.gray}  Run 'login ${providerId}' again once Chrome/Edge is installed.${c.reset}\n`);
  } else {
    const health = await provider.healthCheck();
    if (health.authenticated) {
      console.log(`\n${c.green}${c.bold}✔ Successfully authenticated with ${provider.name}!${c.reset}\n`);
    } else {
      console.log(`\n${c.green}✔ Session configured for ${provider.name}! (Profile: ~/.web-ai-code-agent/profiles/${providerId})${c.reset}\n`);
    }
  }

  return providerId;
}

const PROVIDER_ALIASES = {
  'chatgpt': 'chatgpt-web',
  'chatgpt-web': 'chatgpt-web',
  'deepseek': 'deepseek-web',
  'deepseek-web': 'deepseek-web',
  'claude': 'claude-web',
  'claude-web': 'claude-web',
  'gemini': 'gemini-web',
  'gemini-web': 'gemini-web',
  'mock': 'mock-provider',
  'mock-provider': 'mock-provider',
};

async function startInteractiveREPL(orchestrator, providers) {
  const rl = readline.createInterface({ input, output });

  console.log(`${c.green}Interactive REPL session ready.${c.reset}`);
  console.log(`${c.gray}Type a prompt to run, or type 'help', 'health', 'login', 'provider', or 'exit'.${c.reset}\n`);

  let currentProvider = 'mock-provider';

  while (true) {
    try {
      const line = await rl.question(`${c.cyan}web-ai-agent (${currentProvider})>${c.reset} `);
      const trimmed = line.trim();

      if (!trimmed) continue;

      if (trimmed === ':exit' || trimmed === ':quit' || trimmed === 'exit' || trimmed === 'quit' || trimmed === 'q') {
        console.log(`\n${c.gray}Goodbye!${c.reset}`);
        break;
      }

      if (trimmed === ':clear' || trimmed === 'clear' || trimmed === 'cls') {
        console.clear();
        printBanner();
        continue;
      }

      if (trimmed === ':help' || trimmed === 'help' || trimmed === '?') {
        console.log(`
${c.bold}Available Commands:${c.reset}
  help, :help          - Show this help menu
  health, :health      - Check health and readiness of Web AI providers
  history, :history    - Display recent task and audit history
  login <id>, connect  - Authenticate and connect a Web AI session (e.g. login chatgpt-web)
  provider <id>        - Switch active provider (or simply type 'chatgpt', 'deepseek', 'claude', 'gemini')
  clear, cls           - Clear terminal screen
  exit, quit, :exit    - Exit the CLI
  <any prompt>         - Dispatch a coding prompt to the agent orchestrator
`);
        continue;
      }

      if (trimmed === ':health' || trimmed === 'health' || trimmed === 'status') {
        await runHealthCheck(providers);
        continue;
      }

      if (trimmed === ':history' || trimmed === 'history' || trimmed === 'audit' || trimmed === 'tasks') {
        await showHistory(process.cwd());
        continue;
      }

      if (trimmed === ':login' || trimmed === 'login' || trimmed === ':connect' || trimmed === 'connect') {
        const loggedIn = await runLoginFlow(currentProvider, providers, rl);
        if (loggedIn && loggedIn !== 'mock-provider' && providers.has(loggedIn)) {
          currentProvider = loggedIn;
          console.log(`\nActive provider set to: ${c.bold}${c.green}${currentProvider}${c.reset} (${providers.get(currentProvider).name})\n`);
        }
        continue;
      }

      if (trimmed.startsWith(':login ') || trimmed.startsWith('login ') || trimmed.startsWith('connect ')) {
        const target = trimmed.replace(/^:?(login|connect)\s+/, '').trim();
        const mappedTarget = PROVIDER_ALIASES[target.toLowerCase()] || target;
        const loggedIn = await runLoginFlow(mappedTarget, providers, rl);
        if (loggedIn && loggedIn !== 'mock-provider' && providers.has(loggedIn)) {
          currentProvider = loggedIn;
          console.log(`\nActive provider set to: ${c.bold}${c.green}${currentProvider}${c.reset} (${providers.get(currentProvider).name})\n`);
        }
        continue;
      }

      if (trimmed === ':provider' || trimmed === 'provider' || trimmed === ':providers' || trimmed === 'providers') {
        console.log(`\n${c.bold}Current Active Provider:${c.reset} ${c.green}${c.bold}${currentProvider}${c.reset}`);
        console.log(`\n${c.bold}Available Providers:${c.reset}`);
        for (const [id, provider] of providers.entries()) {
          const marker = id === currentProvider ? ` ${c.green}◀ ACTIVE${c.reset}` : '';
          console.log(`  • ${c.cyan}${id.padEnd(16)}${c.reset} - ${provider.name}${marker}`);
        }
        console.log(`\n${c.gray}To switch: type 'provider <id>' or simply 'chatgpt', 'deepseek', 'claude', 'gemini'${c.reset}\n`);
        continue;
      }

      if (trimmed.startsWith(':provider ') || trimmed.startsWith('provider ') || trimmed.startsWith('use ')) {
        const target = trimmed.replace(/^:?(provider|use)\s+/, '').trim();
        const mapped = PROVIDER_ALIASES[target.toLowerCase()] || target;
        if (providers.has(mapped)) {
          currentProvider = mapped;
          console.log(`\nActive provider set to: ${c.bold}${c.green}${currentProvider}${c.reset} (${providers.get(mapped).name})\n`);
        } else {
          console.log(`\n${c.red}Unknown provider "${target}".${c.reset}`);
          console.log(`Available: ${Array.from(providers.keys()).join(', ')}\n`);
        }
        continue;
      }

      // Shorthand: just type 'chatgpt', 'claude', etc. to switch provider
      if (PROVIDER_ALIASES[trimmed.toLowerCase()]) {
        currentProvider = PROVIDER_ALIASES[trimmed.toLowerCase()];
        console.log(`\nActive provider set to: ${c.bold}${c.green}${currentProvider}${c.reset} (${providers.get(currentProvider).name})\n`);
        continue;
      }

      // Execute prompt
      await executeTask(orchestrator, providers, trimmed, 'custom', currentProvider);
    } catch (err) {
      stopSpinner();
      console.error(`${c.red}Error:${c.reset}`, err.message);
    }
  }

  rl.close();
}

const VERSION = '0.1.0';
const KNOWN_PROVIDERS = ['mock-provider', 'chatgpt-web', 'deepseek-web', 'claude-web', 'gemini-web'];

function printHelp() {
  console.log(`
${c.cyan}${c.bold}Web AI Code Agent CLI v${VERSION}${c.reset}
${c.gray}Local-first, privacy-preserving AI pair programming platform${c.reset}

${c.bold}USAGE:${c.reset}
  web-ai-agent [options] [prompt]

${c.bold}OPTIONS:${c.reset}
  --help, -h              Show this help message
  --version, -v           Show version number
  --health                Run provider health checks
  --history               Display recent task and audit history
  --login <id>            Authenticate & connect a Web AI session
  --provider <id>         Select AI provider (default: mock-provider)

${c.bold}PROVIDERS:${c.reset}
  ${KNOWN_PROVIDERS.join(', ')}

${c.bold}EXAMPLES:${c.reset}
  web-ai-agent                                    Start interactive REPL
  web-ai-agent --login chatgpt-web                Log in to ChatGPT Web
  web-ai-agent "Fix the auth bug in login.ts"     Run a single task
  web-ai-agent --provider chatgpt-web "Refactor"  Use specific provider
  web-ai-agent --health                           Check provider status

${c.bold}INTERACTIVE REPL COMMANDS:${c.reset}
  help, :help          Show available REPL commands
  health, :health      Check provider health and connection
  login <id>           Authenticate & connect a provider
  provider <id>        Switch active provider
  history, :history    Show task history
  clear, cls           Clear terminal screen
  exit, quit           Exit the CLI
`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--version') || args.includes('-v')) {
    console.log(VERSION);
    return;
  }

  if (args.includes('--help') || (args.includes('-h') && !args.includes('--health'))) {
    printHelp();
    return;
  }

  printBanner();

  const workspaceRoot = process.cwd();
  const providers = initProviders();
  const orchestrator = new AgentOrchestrator(workspaceRoot, providers);

  // Graceful shutdown
  let isShuttingDown = false;
  const shutdown = async (reason) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    stopSpinner();
    console.log(`\n${c.yellow}[Shutdown] ${reason}. Cleaning up...${c.reset}`);
    // Close tracked browser contexts
    for (const ctx of openBrowserContexts) {
      try { await ctx.close(); } catch { }
    }
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('Received SIGINT (Ctrl+C)'));
  process.on('SIGTERM', () => shutdown('Received SIGTERM'));
  process.on('uncaughtException', (err) => {
    stopSpinner();
    console.error(`\n${c.red}[Fatal] Uncaught Exception:${c.reset}`, err.message);
    shutdown('Uncaught exception').then(() => process.exit(1));
  });
  process.on('unhandledRejection', (reason) => {
    stopSpinner();
    console.error(`\n${c.red}[Fatal] Unhandled Promise Rejection:${c.reset}`, reason);
    shutdown('Unhandled rejection').then(() => process.exit(1));
  });

  if (args.includes('--health')) {
    await runHealthCheck(providers);
    return;
  }

  if (args.includes('--history')) {
    await showHistory(workspaceRoot);
    return;
  }

  if (args.includes('--login') || args[0] === 'login') {
    const targetIdx = args.includes('--login') ? args.indexOf('--login') + 1 : 1;
    const target = args[targetIdx] || 'chatgpt-web';
    const mappedTarget = PROVIDER_ALIASES[target.toLowerCase()] || target;
    const rl = readline.createInterface({ input, output });
    await runLoginFlow(mappedTarget, providers, rl);
    rl.close();
    return;
  }

  // Validate --provider flag
  const providerFlagIdx = args.indexOf('--provider');
  let selectedProvider = 'mock-provider';
  if (providerFlagIdx >= 0) {
    const providerArg = args[providerFlagIdx + 1];
    if (!providerArg || providerArg.startsWith('-')) {
      console.error(`${c.red}Error: --provider flag requires a provider ID.${c.reset}`);
      console.log(`Available providers: ${KNOWN_PROVIDERS.join(', ')}`);
      process.exit(1);
    }
    const mapped = PROVIDER_ALIASES[providerArg.toLowerCase()] || providerArg;
    if (!KNOWN_PROVIDERS.includes(mapped)) {
      console.error(`${c.red}Error: Unknown provider "${providerArg}".${c.reset}`);
      console.log(`Available providers: ${KNOWN_PROVIDERS.join(', ')}`);
      process.exit(1);
    }
    selectedProvider = mapped;
  }

  // Check for inline prompt argument
  const nonFlagArgs = args.filter((arg, i) => {
    if (arg.startsWith('-')) return false;
    if (i > 0 && args[i - 1] === '--provider') return false;
    return true;
  });

  if (nonFlagArgs.length > 0) {
    const prompt = nonFlagArgs.join(' ');
    await executeTask(orchestrator, providers, prompt, 'custom', selectedProvider);
    return;
  }

  // Default: interactive REPL
  await startInteractiveREPL(orchestrator, providers);
}

main().catch((err) => {
  console.error(`\n${c.red}Fatal CLI Error:${c.reset}`, err);
  process.exit(1);
});