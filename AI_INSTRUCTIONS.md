# Web AI Code Agent — AI Agent Master Instructions & 16-Part Vibe Coding Playbook

> **Target Audience**: AI Agents (Antigravity, Cursor, Claude, GPT, DeepSeek, etc.) and human developers vibe-coding on the `web-ai-code-agent` monorepo.
> **Objective**: Maintain architectural purity, type safety, human-in-the-loop security, continuous git tracking, and high velocity while developing and fixing bugs across all modules.

---

## 🧭 1. Architectural Division & 16 Granular Subsystems

The project is structured into **16 modular, decoupled parts** spanning packages, applications, security systems, and verification harnesses:

```
web-ai-code-agent/
│
├── 📦 packages/
│   ├── shared/
│   │   ├── [Part 1]  Shared Domain Entities & Lifecycle State Models (models.ts)
│   │   └── [Part 2]  Typed Event Bus & Asynchronous Pub/Sub (events.ts)
│   │
│   ├── protocol/
│   │   └── [Part 3]  Versioned Wire Protocol & Message Serialization (messages.ts)
│   │
│   ├── provider-sdk/
│   │   ├── [Part 4]  Provider SDK & Core Provider Interfaces (types.ts)
│   │   └── [Part 5]  Mock Provider Test Harness & Simulation Engine (mock.ts)
│   │
│   ├── providers/
│   │   ├── [Part 6]  ChatGPT & Claude Web Adapters (chatgpt.ts, claude.ts)
│   │   └── [Part 7]  DeepSeek & Gemini Web Adapters (deepseek.ts, gemini.ts)
│   │
│   ├── context-engine/
│   │   ├── [Part 8]  Secret Scanner & Data Redaction Subsystem (secret-scanner.ts)
│   │   └── [Part 9]  Code Context Ranker & Workspace Intelligence (context-ranker.ts, index.ts)
│   │
│   ├── action-engine/
│   │   ├── [Part 10] Path-Sandboxed File Actuators & Unified Patch Engine (file-tools.ts)
│   │   ├── [Part 11] Terminal Actuator & Command Risk Classification Engine (terminal-tools.ts)
│   │   └── [Part 12] Git Version Tracking, Checkpoints & Rollback Engine (git-tools.ts)
│   │
│   ├── storage/
│   │   └── [Part 13] SQLite Persistence, Audit Logging & Repositories (database.ts)
│   │
│   └── config/
│       └── [Part 14] Security Policies, Permission Modes & Config Management (schema.ts)
│
├── 🚀 apps/
│   ├── agent/
│   │   └── [Part 15] Agent Core Brain, Orchestrator & Model Router (orchestrator.ts, model-router.ts)
│   │
│   └── browser-worker/ & extension/
│       └── [Part 16] Playwright Automation Daemon, VS Code Extension UI & E2E Tests
│
└── 📚 docs/, 🧪 tests/, 🛠️ scripts/
```

---

## ⚡ 2. Core "Vibe Coding" Principles for AI Agents

When implementing features or fixing bugs in this repository, **all AI agents MUST follow these 9 golden rules**:

### 1. Read Before Write
- Inspect existing interfaces in `packages/shared/src/models.ts` and `packages/protocol/src/messages.ts` before modifying anything.
- Understand the import graph: `packages/shared` has zero internal monorepo dependencies; all packages import from `packages/shared`.

### 2. Never Leak DOM Selectors into Core Brain
- **STRICT BOUNDARY**: `apps/agent` and `packages/action-engine` must NEVER contain website URLs, CSS selectors, or Playwright DOM logic.
- All DOM selectors belong exclusively in `packages/providers` or `apps/browser-worker`.

### 3. Untrusted Model Output & Strict Sanitization
- Every LLM response is inherently untrusted. Never pipe model output directly to `eval()`, `fs.writeFile()`, or `child_process.exec()`.
- Model output must flow through: `Extract -> JSON Parse / Schema Validate -> Safety Policy -> Permission Check -> Diff Preview -> Execution -> Verification`.

### 4. Workspace Boundary Defense
- All file operations in `packages/action-engine` must resolve against `workspaceRoot` and verify `path.relative()` does not escape the boundary (`..`).
- Deny any attempt to access files outside the workspace unless explicit user override policy exists.

### 5. Automatic Secret Protection
- Files matching `.env*`, `id_rsa`, `*.pem`, `credentials.json`, `service-account*.json` must be blocked by default in `packages/context-engine`.
- Always run text through `SecretScanner.redactSecrets()` before feeding it to any prompt or logging subsystem.

### 6. Strict TypeScript Project References
- The monorepo uses `tsc -b` (composite project references).
- When creating a new package or app, always:
  1. Add `"composite": true` in its `tsconfig.json`.
  2. Reference its dependencies in the `"references"` array.
  3. Register the path in the root `tsconfig.json`.

### 7. Run Test & Build Verification Loops
- After every edit:
  ```bash
  # Step 1: Check compilation
  pnpm run build   # (runs tsc -b)

  # Step 2: Run automated test suite
  pnpm run test    # (runs node scripts/run-tests.mjs)
  ```

### 8. Focused Git Commits
- Use conventional commits: `feat: ...`, `fix: ...`, `refactor: ...`, `test: ...`, `docs: ...`.

### 9. 🔴 MANDATORY: Auto-Commit to Git on Every Single Change
- **RULE**: An AI agent must NEVER end its response turn with uncommitted git modifications.
- After completing any modification, addition, bug fix, or refactor, the AI agent **MUST automatically run**:
  ```bash
  git add .
  git commit -m "<type>(<scope>): <concise description of what changed>"
  ```
- Always verify `git status` indicates `nothing to commit, working tree clean`.

---

## 🔍 3. Deep Working Details for Each of the 16 Parts

---

### 🧩 Part 1: Shared Domain Entities & Lifecycle State Models
- **Location**: `packages/shared/src/models.ts`
- **Responsibilities**: Defines immutable types for the entire system: 15-state task lifecycle, actions, risk ratings, task types, and audit entities.
- **Key Types**:
  - `TaskStatus`: `'CREATED' | 'ANALYZING' | 'COLLECTING_CONTEXT' | 'PLANNING' | 'SELECTING_PROVIDER' | 'SENDING' | 'WAITING_RESPONSE' | 'PARSING' | 'VALIDATING' | 'AWAITING_APPROVAL' | 'EXECUTING' | 'VERIFYING' | 'COMPLETED' | 'FAILED' | 'RETRYING' | 'CANCELLED'`
  - `ActionRiskLevel`: `'low' | 'medium' | 'high' | 'critical'`
  - `AgentTask`, `ActionPayload`, `ActionResult`, `VerificationResult`, `AuditLogEntry`.

---

### 📡 Part 2: Typed Event Bus & Asynchronous Pub/Sub
- **Location**: `packages/shared/src/events.ts`
- **Responsibilities**: Provides decoupled event-driven communication between subsystems.
- **Key Types & Classes**:
  - `AgentEventMap`: Strongly-typed mapping for `task.statusChanged`, `action.started`, `verification.passed`, `approval.requested`, etc.
  - `TypedEventEmitter`: Async event bus with `on()`, `off()`, and `emit()`.

---

### 📬 Part 3: Versioned Wire Protocol & Message Serialization
- **Location**: `packages/protocol/src/messages.ts`
- **Responsibilities**: Defines the versioned JSON IPC wire format between Extension $\leftrightarrow$ Agent Brain and Agent $\leftrightarrow$ Browser Worker.
- **Key Helpers**:
  - `PROTOCOL_VERSION = 1`
  - `createProtocolMessage<T>(type, payload, requestId)`
  - Payloads: `TaskCreatePayload`, `TaskProgressPayload`, `ApprovalRequestPayload`, `DiffPreviewPayload`, `WorkerPromptPayload`, `WorkerResponsePayload`.

---

### 🔌 Part 4: Provider SDK & Core Provider Interfaces
- **Location**: `packages/provider-sdk/src/types.ts`
- **Responsibilities**: Core abstraction layer decoupling the agent brain from specific AI backends.
- **Key Interfaces**:
  - `WebAIProvider`: Lifecycle methods `initialize()`, `healthCheck()`, `openSession()`, `sendPrompt()`, `waitForCompletion()`, `extractResponse()`, `closeSession()`.
  - `ProviderCapabilities`: Flags for `supportsStreaming`, `supportsCode`, `supportsLongContext`, `supportsAttachments`, `supportsImages`.

---

### 🎭 Part 5: Mock Provider Test Harness & Simulation Engine
- **Location**: `packages/provider-sdk/src/mock.ts`
- **Responsibilities**: Deterministic local test harness that returns configurable JSON actions for offline CI/CD and unit testing.
- **Key Classes**:
  - `MockWebAIProvider`: Allows injecting mock prompt responses via `setMockResponse()` and verifies extraction without live browser sessions.

---

### 🤖 Part 6: ChatGPT & Claude Web Adapters
- **Location**: `packages/providers/src/chatgpt.ts`, `packages/providers/src/claude.ts`
- **Responsibilities**: DOM selectors, textarea composer targeting, stop-generating heuristics, and response parsing for ChatGPT and Claude web applications.
- **Key Classes**:
  - `ChatGPTAdapter`: Targets `#prompt-textarea`, `button[data-testid="send-button"]`, `[data-message-author-role="assistant"]`.
  - `ClaudeAdapter`: Targets `div[contenteditable="true"].ProseMirror`, `button[aria-label="Send Message"]`, `.font-claude-message`.

---

### ⚡ Part 7: DeepSeek & Gemini Web Adapters
- **Location**: `packages/providers/src/deepseek.ts`, `packages/providers/src/gemini.ts`
- **Responsibilities**: DOM selectors, input typing, generating state detection, and markdown assistant extraction for DeepSeek and Google Gemini web apps.
- **Key Classes**:
  - `DeepSeekAdapter`: Targets `textarea#chat-input`, `.send-btn`, `.ds-markdown--assistant`.
  - `GeminiAdapter`: Targets `.ql-editor`, `button[aria-label*="Send message"]`, `model-response`.

---

### 🛡️ Part 8: Secret Scanner & Data Redaction Subsystem
- **Location**: `packages/context-engine/src/secret-scanner.ts`
- **Responsibilities**: Automatically detects and masks sensitive files and credential strings before assembling context.
- **Key Classes**:
  - `SecretScanner`:
    - `isSensitiveFilePath(path)`: Blocks `.env*`, `id_rsa`, `*.pem`, `credentials.json`, `service-account*.json`.
    - `redactSecrets(text)`: Regex redactor for AWS keys (`AKIA...`), GitHub PATs (`ghp_...`), OpenAI keys (`sk-...`), and Bearer tokens.

---

### 🧠 Part 9: Code Context Ranker & Workspace Intelligence
- **Location**: `packages/context-engine/src/context-ranker.ts`, `packages/context-engine/src/index.ts`
- **Responsibilities**: Scores and prioritizes repository files to stay within token budgets while maximizing context relevance.
- **Key Classes**:
  - `ContextRanker`: Ranks files by active editor status, test file relationships, config dependencies, and keyword frequency.
  - `ContextEngine`: Coordinates context gathering and secret redaction.

---

### 📝 Part 10: Path-Sandboxed File Actuators & Unified Patch Engine
- **Location**: `packages/action-engine/src/file-tools.ts`
- **Responsibilities**: Executes read, write, delete, and patch operations with strict workspace boundary sandboxing.
- **Key Classes**:
  - `FileTools`: Enforces `resolveSafePath()` to prevent directory traversal (`..` escapes), provides atomic writes and unified diff patching.

---

### 💻 Part 11: Terminal Actuator & Command Risk Classification Engine
- **Location**: `packages/action-engine/src/terminal-tools.ts`
- **Responsibilities**: Runs terminal commands with strict timeouts and dynamic risk categorization.
- **Key Classes**:
  - `TerminalTools`: `classifyRisk(command)` maps commands to `low` (`git status`), `medium` (`npm test`), `high` (`npm install`), or `critical` (`rm -rf`, `drop database`).

---

### ⏪ Part 12: Git Version Tracking, Checkpoints & Rollback Engine
- **Location**: `packages/action-engine/src/git-tools.ts`
- **Responsibilities**: Provides version control integration for diff inspections, safety checkpoints, and instant rollback.
- **Key Classes**:
  - `GitTools`: `status()`, `diff()`, `createCheckpoint(name)`, `rollback()`.

---

### 🗄️ Part 13: SQLite Persistence, Audit Logging & Repositories
- **Location**: `packages/storage/src/database.ts`
- **Responsibilities**: Manages local database storage for tasks, sessions, executed actions, and comprehensive audit trails.
- **Key Classes**:
  - `LocalStorageDatabase`: Local SQLite/JSON persistence repository initialized at workspace root (`.web-ai-agent-db.json`).

---

### 🔒 Part 14: Security Policies, Permission Modes & Config Management
- **Location**: `packages/config/src/schema.ts`
- **Responsibilities**: Defines and validates user security configurations, permission levels, and provider priorities.
- **Key Types & Constants**:
  - `PermissionMode`: `'READ_ONLY' | 'SUGGEST' | 'INTERACTIVE' | 'TRUSTED'`
  - `SecurityPolicyConfig`: Policy boundary rules, allowed terminal flags, delete confirmation rules.
  - `defaultAppConfig`: Default safe application configuration.

---

### 🧠 Part 15: Agent Core Brain, Orchestrator & Model Router
- **Location**: `apps/agent/src/core/orchestrator.ts`, `apps/agent/src/core/model-router.ts`, `apps/agent/src/safety/safety-engine.ts`
- **Responsibilities**: Central brain managing the complete 15-state lifecycle, deterministic model routing, safety policy enforcement, and autonomous retry feedback loops.
- **Key Classes**:
  - `AgentOrchestrator`: Coordinates the full task execution loop.
  - `ModelRouter`: Routes tasks based on capabilities and task type with automated fallback.
  - `SafetyEngine`: Evaluates actions against active security policy.

---

### 🖥️ Part 16: Playwright Browser Worker, VS Code Extension UI & Verification
- **Location**: `apps/browser-worker/src/*`, `apps/extension/src/*`, `tests/*`, `scripts/*`
- **Responsibilities**: Manages Playwright browser automation, VS Code extension commands, Webview chat sidebar, diff previews, DOM fixtures, and automated test runners.
- **Key Classes & Files**:
  - `BrowserManager`: Browser launching and persistent user profile context management.
  - `PageController`: Prompt submission and DOM response extraction.
  - `apps/extension/src/commands/index.ts`: Registers VS Code commands (`webai.*`).
  - `apps/extension/src/webview/chat-panel.ts`: Webview chat UI renderer.
  - `scripts/run-tests.mjs`: Monorepo automated test runner.

---

## 🐛 4. Bug Fixing & Troubleshooting Protocols

### Scenario A: Provider Web Interface Changed (Selector Drift)
1. **Symptom**: Browser worker times out waiting for composer or response container.
2. **Fix Procedure**:
   - Inspect the failing provider adapter in `packages/providers/src/<provider>.ts`.
   - Update `ProviderSelectorConfig` with secondary and tertiary fallback selectors (prefer `role`, `aria-label`, or data attributes over fragile class names).
   - Save updated HTML sample in `tests/fixtures/providers/<provider>/`.
   - Run tests: `pnpm run test`.
   - **Commit**: `git commit -m "fix(providers): update <provider> DOM selectors for new UI"`.

### Scenario B: AI Generated Unparseable / Non-JSON Output
1. **Symptom**: Model output is wrapped in conversational markdown or unescaped backticks.
2. **Fix Procedure**:
   - Enhance the parser in `apps/agent/src/core/orchestrator.ts` to extract JSON from markdown code fences (````json ... ````).
   - If JSON parsing fails, fall back to extracting unified diff patches from ````diff ... ```` blocks.
   - **Commit**: `git commit -m "fix(agent): support resilient markdown codeblock JSON parsing"`.

### Scenario C: TypeScript Composite Build Error (`tsc -b`)
1. **Symptom**: `error TS6305: Output file has not been built from source file`.
2. **Fix Procedure**:
   - Check `tsconfig.json` in the referencing package: ensure the referenced package is listed in `"references"`.
   - Ensure the dependency has `"composite": true` and `"declaration": true`.
   - Run `pnpm run clean && pnpm run build`.

---

## 📋 5. Agent Verification Checklist Before Ending Any Turn

When an AI agent finishes any task in this codebase, verify:

- [ ] All new/modified files adhere to strict TypeScript types (no `any` without explicit reason).
- [ ] No architectural boundaries are crossed (e.g. no Playwright imports in `packages/action-engine` or `apps/agent`).
- [ ] `pnpm run build` succeeds with **0 errors**.
- [ ] `pnpm run test` passes all test suites.
- [ ] **MANDATORY**: `git add .` and `git commit -m "<conventional_commit_message>"` have been executed.
- [ ] `git status` reports `working tree clean`.
