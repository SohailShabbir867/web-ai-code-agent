# 🤖 Web AI Code Agent

<div align="center">

[![TypeScript](https://img.shields.io/badge/TypeScript-5.4+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%20%7C%2020%20%7C%2022-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Playwright](https://img.shields.io/badge/Playwright-Automation-45ba4b?logo=playwright&logoColor=white)](https://playwright.dev/)
[![pnpm](https://img.shields.io/badge/pnpm-9.x-orange?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**An open-source, local-first VS Code coding agent platform that connects to web-based AI assistants through browser automation — keeping all code context, safety policies, diff approvals, and executions 100% local.**

[⚡ 1-Minute Quickstart](#-1-minute-quickstart) •
[🎮 CLI & REPL](#-cli--interactive-repl) •
[🌐 Web AI Providers](#-web-ai-providers) •
[🏛️ Architecture](#-high-level-architecture) •
[🔄 16-State Lifecycle](#-16-state-task-lifecycle) •
[🛡️ Security Model](#-security--safety-model) •
[🐳 Docker](#-docker-setup) •
[❓ Troubleshooting](#-troubleshooting--faq)

</div>

---

## 💡 Why Web AI Code Agent?

Traditional AI coding extensions require paid API keys, enforce strict token rate limits, and transmit your entire proprietary codebase to third-party cloud infrastructure.

**Web AI Code Agent** provides a privacy-preserving alternative:
- **Zero API Keys Required**: Connects to regular, user-authenticated browser sessions of ChatGPT Web, DeepSeek Web, Claude Web, or Gemini Web via headless/headful Playwright automation.
- **100% Local-First**: Workspace indexing, AST symbol mapping, unified diff previews, terminal execution, safety policy enforcement, and audit logs remain strictly on your local machine.
- **Human-in-the-Loop Safety**: AI responses are treated as *untrusted proposals*. All proposed edits generate side-by-side unified diffs requiring explicit confirmation before touching your disk.
- **Reflexion Self-Healing**: Automatically executes tests on proposed patches and re-feeds failures into the agent for closed-loop self-correction.

---

## ⚡ 1-Minute Quickstart

No configuration files or API keys needed. Get running in 3 commands:

### Step 1: Clone & Install

```bash
git clone https://github.com/web-ai-code-agent/web-ai-code-agent.git
cd web-ai-code-agent

# Install dependencies (pnpm or npm)
pnpm install
# (or: npm install)
```

### Step 2: Build

```bash
pnpm run build
# (or: npm run build)
```

### Step 3: Run the Live E2E Demo

```bash
pnpm run demo
# (or: npm run demo)
```

You will see the agent create an isolated workspace, detect a legacy authentication vulnerability, invoke the reasoning engine, generate a unified diff patch, execute the safe edit, verify the changes, and record an audit trail in the local SQLite database.

---

## 🎮 CLI & Interactive REPL

The repository includes a standalone CLI binary:

```bash
# Start Interactive REPL mode
node bin/cli.mjs

# Or run a single task directly
node bin/cli.mjs "Refactor src/auth.ts to add input validation"

# Check provider health and readiness
node bin/cli.mjs --health

# View recent task execution history and security audits
node bin/cli.mjs --history

# Specify provider (default: mock-provider)
node bin/cli.mjs --provider chatgpt-web "Fix memory leak in websocket listener"
```

### Interactive REPL Commands

Inside the REPL, you can interact directly with the agent:

```text
web-ai-agent (mock-provider)> :help
Available Commands:
  :health          - Check health and readiness of Web AI providers
  :history         - Display recent task and audit history
  :provider <id>   - Switch active provider
  :exit / :quit    - Exit the CLI
  <any text>       - Dispatch coding task to agent orchestrator
```

---

## 🌐 Web AI Providers

| Provider | ID | Description | Capabilities |
| :--- | :--- | :--- | :--- |
| **Mock Provider** | `mock-provider` | Offline deterministic provider for local testing and CI/CD | Code, Streaming, Fast |
| **ChatGPT Web** | `chatgpt-web` | Playwright adapter for `chatgpt.com` (GPT-4o, o1, o3-mini) | Code, Streaming, Long Context |
| **DeepSeek Web** | `deepseek-web` | Playwright adapter for `chat.deepseek.com` (DeepSeek-V3, R1) | Code, Streaming, Reasoning |
| **Claude Web** | `claude-web` | Playwright adapter for `claude.ai` (Claude 3.5 Sonnet) | Code, Streaming, Long Context |
| **Gemini Web** | `gemini-web` | Playwright adapter for `gemini.google.com` (Gemini 1.5 Pro) | Code, Streaming, Multimodal |

> [!TIP]
> Out of the box, `mock-provider` works without any browser setup or logins. To use live web providers, the Playwright browser worker connects to your existing browser session profile.

---

## 🏛️ High-Level Architecture

The project is structured as a clean, modular TypeScript monorepo consisting of 12 packages and apps:

```mermaid
graph TD
    User([Developer in VS Code]) <--> Extension[apps/extension: VS Code Webview Panel]
    Extension <-->|Typed IPC Protocol| Agent[apps/agent: Local Agent Core Brain]
    
    subgraph Local Core Brain
        Agent --> ContextEngine[packages/context-engine: Context Ranker & Secret Scanner]
        Agent --> ModelRouter[Model Router & Priority Strategy]
        Agent --> SafetyEngine[packages/config: Safety Policy & Permission Engine]
        Agent --> ActionEngine[packages/action-engine: File, Git & Terminal Actuators]
        Agent --> Storage[packages/storage: SQLite Audit & Session DB]
    end
    
    Agent <-->|Internal Protocol| Worker[apps/browser-worker: Playwright Automation Worker]
    
    subgraph Browser Automation Layer
        Worker --> BrowserManager[Browser & Session Manager]
        Worker --> Adapters[packages/providers: Web AI Adapters]
    end
    
    Adapters --> ChatGPT[ChatGPT Web]
    Adapters --> DeepSeek[DeepSeek Web]
    Adapters --> Gemini[Gemini Web]
    Adapters --> Claude[Claude Web]
    Adapters --> Mock[Mock Provider]
```

### Monorepo Structure

```
├── apps/
│   ├── agent/             # Core orchestrator brain, Reflexion loop, model router, safety engine
│   ├── browser-worker/    # Playwright browser automation daemon and session manager
│   └── extension/         # VS Code extension entrypoint and webview UI panel
├── bin/
│   └── cli.mjs            # Standalone terminal CLI binary
├── packages/
│   ├── shared/            # 16-state task lifecycle, domain entities, TypedEventEmitter
│   ├── protocol/          # Versioned JSON IPC wire protocol, message serialization, JSON repair
│   ├── provider-sdk/      # WebAIProvider contract, capabilities, MockWebAIProvider harness
│   ├── providers/         # ChatGPT, Claude, DeepSeek, Gemini web adapters
│   ├── context-engine/    # Secret scanner, ContextRanker, RepoIndexer (AST symbol map)
│   ├── action-engine/     # File tools (ACI search/replace), Terminal tools (risk classifier), Git
│   ├── storage/           # Local JSON/SQLite database with atomic writes and audit logging
│   └── config/            # Security policy configuration and permission modes
├── docs/                  # Architecture, provider adapter guide, threat model, API reference
├── scripts/               # Test runner, E2E demo runner, clean tree checker
└── .github/workflows/     # CI/CD test matrix (Node 18, 20, 22) and release workflows
```

---

## 🔄 16-State Task Lifecycle

Every task progresses through an explicit, observable 16-state lifecycle:

```
[CREATED]
   │
   ▼
[ANALYZING]
   │
   ▼
[COLLECTING_CONTEXT] ──► (Scans workspace, filters binary/secrets, indexes symbols)
   │
   ▼
[PLANNING] ────────────► (Decomposes task into step-by-step action payloads)
   │
   ▼
[SELECTING_PROVIDER] ──► (Evaluates health, capabilities, priority)
   │
   ▼
[SENDING] ─────────────► (Fills prompt in browser session)
   │
   ▼
[WAITING_RESPONSE] ────► (Streams response tokens and generation markers)
   │
   ▼
[PARSING] ─────────────► (Extracts JSON actions from markdown with auto-repair)
   │
   ▼
[VALIDATING] ──────────► (Zod schema validation, path sandboxing & permission checks)
   │
   ▼
[AWAITING_APPROVAL] ───► (Presents unified diff preview & risk rating to user)
   │
   ├── [Approved] ──► [EXECUTING] ──► [VERIFYING] ──► [COMPLETED]
   │                                      │
   │                                  [Failed Test]
   │                                      │
   │                                      ▼
   │                                  [RETRYING] ──► (Reflexion self-correction loop)
   │
   └── [Denied/Cancelled] ──► [CANCELLED]
```

---

## 🛡️ Security & Safety Model

### 1. Permission Modes

Configure your desired autonomy level in settings or config:

| Mode | Reads | Edits | Terminal Commands | Destructive Actions |
| :--- | :---: | :---: | :---: | :---: |
| `READ_ONLY` | Auto | ❌ Blocked | ❌ Blocked | ❌ Blocked |
| `SUGGEST` (Default) | Auto | Prompt Diff | Prompt Approval | ❌ Blocked |
| `INTERACTIVE` | Auto | Prompt Diff | Prompt Approval | Prompt Confirmation |
| `TRUSTED` | Auto | Auto | Low/Med Auto | Prompt Confirmation |

### 2. Path Sandboxing
All file system operations are strictly constrained to the active workspace directory. Path traversal attempts (`../../etc/passwd` or outside relative paths) throw immediate `SecurityException` errors.

### 3. Secret Scanner & Redaction
Automatically scans and strips sensitive tokens prior to sending prompts to any AI model:
- `.env` and `.env.*` files
- Private keys (`id_rsa`, `*.pem`, `*.key`)
- AWS access keys (`AKIA...`), GitHub PATs (`ghp_...`), Anthropic/OpenAI API keys, Bearer tokens

---

## 🐳 Docker Setup

Run the agent in an isolated, pre-configured container with Playwright and Chromium:

```bash
# Build and run with Docker Compose
docker compose up --build

# Or build standalone Docker image
docker build -t web-ai-code-agent .
docker run -it -v $(pwd):/workspace web-ai-code-agent
```

---

## 🧪 Testing & Validation

```bash
# Run all 14 automated subsystem test suites
pnpm run test
# (or: npm test)

# Run full End-to-End Live Workflow Demo
pnpm run demo
# (or: npm run demo)

# Run TypeScript compilation across all 12 monorepo packages
pnpm run build
```

---

## ❓ Troubleshooting & FAQ

<details>
<summary><b>Q: Do I need paid OpenAI or Anthropic API keys?</b></summary>

**No.** Web AI Code Agent is explicitly designed to work without paid API keys. It uses browser automation with your regular web sessions, or the built-in offline `mock-provider` for testing.
</details>

<details>
<summary><b>Q: What Node.js versions are supported?</b></summary>

Node.js **18.x**, **20.x** (recommended LTS), and **22.x** are officially supported and continuously validated in CI.
</details>

<details>
<summary><b>Q: How do I install Playwright browsers if they are missing?</b></summary>

Run:
```bash
npx playwright install chromium
```
</details>

<details>
<summary><b>Q: On Windows PowerShell, `pnpm` or scripts fail with execution policy error?</b></summary>

Run PowerShell as Administrator and enable script execution:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```
Alternatively, you can run all scripts using standard `node`:
```powershell
node scripts/run-tests.mjs
node scripts/run-e2e-demo.mjs
node bin/cli.mjs
```
</details>

<details>
<summary><b>Q: How do I write a custom Web AI adapter?</b></summary>

Read the step-by-step guide at [`docs/providers/adapter-guide.md`](./docs/providers/adapter-guide.md) to implement the `WebAIProvider` interface with custom DOM selectors.
</details>

---

## 📚 Documentation

- [Architecture Overview & Sequence Diagrams](./docs/architecture/README.md)
- [Provider Adapter Development Guide](./docs/providers/adapter-guide.md)
- [Security Model & Threat Matrix](./docs/security/threat-model.md)
- [Local Development Guide](./docs/development/local-dev.md)
- [Public API Reference](./docs/development/api-reference.md)
- [Contributing Guidelines](./CONTRIBUTING.md)
- [Security Policy & Vulnerability Reporting](./SECURITY.md)
- [Changelog](./CHANGELOG.md)

---

## 📜 License

Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for full details.
