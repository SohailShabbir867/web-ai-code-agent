# Web AI Code Agent

> **Open-source, local-first VS Code coding agent that connects to web-based AI assistants through browser automation.**

---

## 🤖 AI Agents & Vibe Coding Playbook

Working on this repository with AI coding assistants? Read the [**AI_INSTRUCTIONS.md**](./AI_INSTRUCTIONS.md) playbook for architectural rules, vibe-coding best practices, bug fixing protocols, and phase-by-phase roadmaps.

---

## 📖 Overview

**Web AI Code Agent** is a modular, provider-independent coding partner built inside VS Code. Rather than locking developers into proprietary cloud APIs or direct API keys, it enables developers to harness browser-based reasoning backends (ChatGPT Web, DeepSeek Web, Gemini Web, Claude Web, or Mock Provider) while keeping code context, safety policies, diff approvals, terminal executions, and audit storage strictly on the developer's local machine.

```
+--------------------------------------------------------------+
|                         DEVELOPER                            |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                       VS CODE EXTENSION                      |
|                                                              |
| Chat Sidebar | Commands | Diagnostics | Diff Preview         |
+-------------------------------+------------------------------+
                                |
                         Local Protocol
                                |
                                v
+--------------------------------------------------------------+
|                       LOCAL AGENT BRAIN                      |
|                                                              |
| Task Orchestrator | Context Engine | Action Planner          |
| Model Router      | Safety Engine  | Storage (SQLite)        |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                    PLAYWRIGHT BROWSER WORKER                 |
|                                                              |
| Browser Manager | Page Controller | Provider Adapters        |
+-------------------------------+------------------------------+
                                |
               +----------------+----------------+
               |                |                |
               v                v                v
         ChatGPT Web      DeepSeek Web       Gemini Web
```

---

## 🚀 Key Features

- 🏠 **Local-First Architecture**: Your source code, SQLite database, workspace index, and audit logs never leave your machine unless intentionally provided to the selected model.
- 🔄 **Provider-Independent Adapters**: Interchangeable reasoning backends across ChatGPT Web, DeepSeek Web, Gemini Web, Claude Web, and Mock testing environments.
- 🛡️ **Human-in-the-Loop Safety**: AI proposals are untrusted. Every destructive command or file modification undergoes risk classification, policy validation, and interactive diff approval.
- 🔍 **Context Engine & Secret Scanner**: Automatically detects and redacts `.env`, API keys, private certificates, and tokens before assembling prompt context.
- ⏪ **Checkpoints & Rollbacks**: Uses local Git tracking to preview unified diffs and roll back unwanted alterations cleanly.
- ⚡ **15-State Task State Machine**: Explicit, observable event pipeline with typed event bus notifications for every stage of execution.

---

## 📂 Monorepo Structure

```
web-ai-code-agent/
├── apps/
│   ├── extension/          # VS Code extension UI, commands & webviews
│   ├── agent/              # Local agent core brain, orchestration & safety
│   └── browser-worker/     # Playwright automation worker & page controllers
├── packages/
│   ├── shared/             # Domain models, event bus & task interfaces
│   ├── protocol/           # Typed IPC protocol & message definitions
│   ├── provider-sdk/       # Provider interface, capabilities & mock engine
│   ├── providers/          # AI Web adapters (ChatGPT, DeepSeek, Gemini, Claude)
│   ├── action-engine/      # File, terminal & Git tool runners
│   ├── context-engine/     # Context ranker & secret protection scanner
│   ├── storage/            # Local SQLite database repositories & audit logs
│   └── config/             # Configuration schemas & security policies
├── docs/
│   ├── architecture/       # Detailed architecture specifications
│   ├── providers/          # Adapter creation & selector guides
│   ├── security/           # Threat model & safety guidelines
│   └── development/        # Local environment & contributor guide
├── tests/
│   ├── e2e/                # Playwright end-to-end smoke tests
│   └── fixtures/           # Sanitized provider DOM fixtures
├── AI_INSTRUCTIONS.md      # AI Agent vibe coding instructions and roadmap
└── scripts/                # Verification and clean tree checks
```

---

## 🛠️ Quickstart & Local Development

### Prerequisites
- Node.js >= 20
- pnpm >= 9 (or `npx pnpm`)
- Git

### Installation & Build

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Build TypeScript monorepo packages and apps
pnpm run build

# 3. Run automated test suites
pnpm run test
```

---

## ⌨️ VS Code Commands

| Command | Description |
| :--- | :--- |
| `Web AI: Open Chat` | Opens the interactive Web AI coding chat panel |
| `Web AI: Ask Selection` | Queries the AI with the highlighted editor code |
| `Web AI: Fix Diagnostics` | Collects compiler errors and requests automated remediation |
| `Web AI: Generate Tests` | Creates unit and integration tests for active file |
| `Web AI: Refactor Selection` | Analyzes code structure and proposes safe refactorings |
| `Web AI: Show Diff` | Opens side-by-side unified diff preview for review |
| `Web AI: Rollback Last Agent Task` | Reverts changes made by the last executed task |
| `Web AI: Provider Status` | Inspects live connection and health of AI Web adapters |

---

## 📜 License

MIT License © 2026 Web AI Code Agent Contributors.
