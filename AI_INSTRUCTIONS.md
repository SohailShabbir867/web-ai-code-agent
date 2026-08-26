# Web AI Code Agent — AI Agent Master Instructions & Vibe Coding Playbook

> **Target Audience**: AI Agents (Antigravity, Cursor, Claude, GPT, DeepSeek, etc.) and human developers vibe-coding on the `web-ai-code-agent` monorepo.
> **Objective**: Maintain architectural purity, type safety, human-in-the-loop security, and high velocity while developing and fixing bugs across all modules.

---

## 🧭 1. Architectural Division & Subsystems

The project is strictly partitioned into decoupled packages and applications:

```
web-ai-code-agent/
│
├── 📦 packages/
│   ├── shared/          # Foundation: Task models, 15-state lifecycle, typed event bus, results
│   ├── protocol/        # Wire format: Extension <-> Agent & Agent <-> Worker JSON schemas & types
│   ├── provider-sdk/    # Contracts: WebAIProvider interface, capabilities, and Mock provider
│   ├── providers/       # Web Adapters: ChatGPT, DeepSeek, Gemini, Claude selector & session definitions
│   ├── action-engine/   # Actuators: Path-safe file operations, risk-aware terminal, git rollback
│   ├── context-engine/  # Intelligence: Context ranker, token budgeter, secret scanner & redactor
│   ├── storage/         # Persistence: Local SQLite database repositories for tasks, sessions & audits
│   └── config/          # Policies: Permission modes (SUGGEST, READ_ONLY, etc.) and boundary rules
│
├── 🚀 apps/
│   ├── agent/           # Brain: Orchestrator, model router, prompt builder, safety engine, daemon
│   ├── browser-worker/  # Automation: Playwright browser manager, page controller, DOM extractors
│   └── extension/       # IDE Frontend: VS Code extension commands, status bar, and chat webviews
│
├── 📚 docs/             # Architecture, provider guides, threat model, local dev
├── 🧪 tests/            # End-to-end smoke tests and sanitized provider DOM fixtures
└── 🛠️ scripts/          # Test runners and git tree verifiers
```

---

## ⚡ 2. Core "Vibe Coding" Principles for AI Agents

When implementing features or fixing bugs in this repository, **all AI agents MUST follow these 8 golden rules**:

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
- Verify `git status` is clean before completing a turn.

---

## 🔍 3. Deep Working Details for Each of the 8 Parts

---

### 🧩 Part 1: Shared Domain & IPC Protocol
- **Location**: `packages/shared`, `packages/protocol`
- **Key Responsibilities**:
  - Defines the core contracts, lifecycle states, event bus, and wire protocol formats.
  - Zero third-party runtime dependencies; pure TypeScript interfaces and light utilities.
- **Core Components & Files**:
  - `packages/shared/src/models.ts`: Defines `AgentTask`, `TaskStatus` (15 explicit states), `TaskType`, `ActionPayload`, `ActionResult`, `ActionRiskLevel`, and `AuditLogEntry`.
  - `packages/shared/src/events.ts`: Implements `TypedEventEmitter` for async event-driven pub/sub across task events.
  - `packages/protocol/src/messages.ts`: Defines `ProtocolMessage<T>`, `createProtocolMessage()`, `PROTOCOL_VERSION = 1`, and payload schemas (`TaskCreatePayload`, `ApprovalRequestPayload`, `DiffPreviewPayload`, etc.).
- **Execution Flow**:
  1. Extension or agent creates a message via `createProtocolMessage('task.create', payload)`.
  2. Event listeners subscribe via `eventBus.on('task.statusChanged', (data) => ...)`.
- **Guidelines for AI Agents**:
  - When adding new action types (e.g. `symbol.find`), update `ActionType` union in `models.ts` and add handling in `action-engine`.
  - Keep message payload types strictly backward-compatible.

---

### 🛡️ Part 2: Context Engine & Secret Scanner
- **Location**: `packages/context-engine`, `packages/config`
- **Key Responsibilities**:
  - Collects relevant project files, active editor state, and diagnostics without overloading token budgets.
  - Guarantees secrets and private keys are never transmitted to AI models.
- **Core Components & Files**:
  - `packages/context-engine/src/secret-scanner.ts`:
    - `isSensitiveFilePath(path)`: Blocks `.env`, `id_rsa`, `*.pem`, `credentials.json`, etc.
    - `redactSecrets(text)`: Replaces AWS keys (`AKIA...`), GitHub PATs (`ghp_...`), OpenAI keys (`sk-...`), and Bearer tokens with redacted masks.
  - `packages/context-engine/src/context-ranker.ts`: Ranks collected files based on active file proximity, test relationships, config files, and query keyword hits.
  - `packages/context-engine/src/index.ts`: `ContextEngine.collectContext()` orchestrates sanitization and ranked snippet assembly.
  - `packages/config/src/schema.ts`: Defines `SecurityPolicyConfig`, permission modes (`READ_ONLY`, `SUGGEST`, `INTERACTIVE`, `TRUSTED`), and `defaultAppConfig`.
- **Guidelines for AI Agents**:
  - Never disable secret scanning. If a new API key format is identified, add its regex pattern to `SecretScanner.secretRegexes`.

---

### ⚙️ Part 3: Action Engine & Local Execution
- **Location**: `packages/action-engine`, `packages/storage`
- **Key Responsibilities**:
  - Safely reads, writes, deletes, and patches workspace files.
  - Executes terminal commands with risk classification and timeouts.
  - Manages Git status, unified diffs, checkpoints, and rollback.
  - Persists audit logs and task history in local SQLite / JSON database.
- **Core Components & Files**:
  - `packages/action-engine/src/file-tools.ts`: Contains `resolveSafePath()` verifying `path.relative()` does not escape the workspace boundary.
  - `packages/action-engine/src/terminal-tools.ts`: `classifyRisk(command)` categorizes commands into `low`, `medium`, `high`, or `critical`.
  - `packages/action-engine/src/git-tools.ts`: Wraps `git status`, `git diff`, `git checkpoint`, and `git rollback`.
  - `packages/storage/src/database.ts`: `LocalStorageDatabase` initializes `.web-ai-agent-db.json` / SQLite tables to save tasks, sessions, and audit entries.
- **Guidelines for AI Agents**:
  - Any mutating file or terminal action must go through `ActionEngine.execute(action)`. Never invoke raw `fs` or `exec` in orchestrators or UI.

---

### 🌐 Part 4: Web AI Provider Adapters
- **Location**: `packages/provider-sdk`, `packages/providers`
- **Key Responsibilities**:
  - Abstract interface for all web-based AI backends.
  - Holds selector configurations, generating state heuristics, and DOM extraction strategies for each website.
- **Core Components & Files**:
  - `packages/provider-sdk/src/types.ts`: `WebAIProvider` interface (`initialize`, `healthCheck`, `openSession`, `sendPrompt`, `waitForCompletion`, `extractResponse`, `closeSession`).
  - `packages/provider-sdk/src/mock.ts`: `MockWebAIProvider` returns deterministic responses for offline testing.
  - `packages/providers/src/chatgpt.ts`: ChatGPT Web adapter and selector mappings.
  - `packages/providers/src/deepseek.ts`: DeepSeek Web adapter with markdown assistant selectors.
  - `packages/providers/src/gemini.ts`: Google Gemini Web adapter with rich-textarea and sparkle animation selectors.
  - `packages/providers/src/claude.ts`: Anthropic Claude Web adapter with ProseMirror contenteditable selectors.
- **Guidelines for AI Agents**:
  - If a provider updates its web UI, update only the corresponding selector mapping in `packages/providers/src/<provider>.ts`.

---

### 🧠 Part 5: Local Agent Core Brain & Orchestrator
- **Location**: `apps/agent`
- **Key Responsibilities**:
  - The central coordinator of the entire system.
  - Implements the 15-state task lifecycle, model routing with deterministic fallback, safety validation, and autonomous retry loop.
- **Core Components & Files**:
  - `apps/agent/src/core/model-router.ts`: Evaluates task requirements and selects the best available provider (e.g. DeepSeek for refactoring/debugging, ChatGPT for explanations/tests).
  - `apps/agent/src/safety/safety-engine.ts`: Evaluates action permissions against the active `SecurityPolicyConfig`.
  - `apps/agent/src/core/orchestrator.ts`: `AgentOrchestrator` executes the complete feedback loop:
    `ANALYZING` $\rightarrow$ `COLLECTING_CONTEXT` $\rightarrow$ `SELECTING_PROVIDER` $\rightarrow$ `SENDING` $\rightarrow$ `WAITING_RESPONSE` $\rightarrow$ `PARSING` $\rightarrow$ `AWAITING_APPROVAL` $\rightarrow$ `EXECUTING` $\rightarrow$ `VERIFYING` $\rightarrow$ `COMPLETED`.
  - `apps/agent/src/main.ts`: Daemon startup script initializing all providers and orchestrator.
- **Guidelines for AI Agents**:
  - Keep `AgentOrchestrator` clean and event-driven. Always emit `task.statusChanged` when transitioning states.

---

### 🌐 Part 6: Playwright Browser Worker Daemon
- **Location**: `apps/browser-worker`
- **Key Responsibilities**:
  - Manages browser instances, user data directory persistence, and page automation.
  - Interacts with web provider DOMs without storing or transmitting raw user passwords.
- **Core Components & Files**:
  - `apps/browser-worker/src/browser/browser-manager.ts`: Manages browser launch, isolated contexts, and graceful shutdown.
  - `apps/browser-worker/src/browser/page-controller.ts`: Navigates to URLs, types prompts into composer elements, waits for stop-generating buttons to disappear, and extracts assistant text.
  - `apps/browser-worker/src/main.ts`: Daemon process entrypoint.
- **Guidelines for AI Agents**:
  - Use user-controlled local profiles so that users log in normally through the browser window. Never automate CAPTCHA bypass or credential theft.

---

### 💻 Part 7: VS Code Extension & Webview UI
- **Location**: `apps/extension`
- **Key Responsibilities**:
  - Integrates with the VS Code IDE API.
  - Registers commands, provides status bar indicators, renders the chat sidebar, and opens interactive unified diff previews.
- **Core Components & Files**:
  - `apps/extension/src/commands/index.ts`: Registers `webai.openChat`, `webai.askSelection`, `webai.fixDiagnostics`, `webai.generateTests`, `webai.refactorSelection`, `webai.showDiff`, `webai.rollbackLastTask`, `webai.providerStatus`.
  - `apps/extension/src/webview/chat-panel.ts`: Generates the HTML/CSS/JS for the Webview chat interface.
  - `apps/extension/src/extension.ts`: VS Code `activate()` and `deactivate()` lifecycle handlers.
- **Guidelines for AI Agents**:
  - Keep UI decoupled from backend logic. The extension communicates with the agent exclusively over IPC / protocol messages.

---

### 🧪 Part 8: E2E Integration, Fixtures & Verification
- **Location**: `tests/`, `scripts/`
- **Key Responsibilities**:
  - Houses unit tests, integration test suites, DOM fixtures, and build verification scripts.
- **Core Components & Files**:
  - `tests/fixtures/providers/`: Sanitized offline HTML fixtures (`chatgpt/composer.html`, `deepseek/response.html`, etc.) for robust parser testing.
  - `tests/e2e/smoke.spec.ts`: Playwright end-to-end smoke test verifying agent lifecycle.
  - `scripts/run-tests.mjs`: Fast test runner validating SecretScanner, Terminal risk classification, Mock provider, and ChatGPT adapter.
  - `scripts/check-clean-tree.mjs`: CI script verifying working tree is clean.
- **Guidelines for AI Agents**:
  - Whenever modifying a feature in Parts 1–7, add corresponding test assertions in `scripts/run-tests.mjs` or `tests/`.

---

## 🐛 4. Bug Fixing & Troubleshooting Protocols

### Scenario A: Provider Web Interface Changed (Selector Drift)
1. **Symptom**: Browser worker times out waiting for composer or response container.
2. **Fix Procedure**:
   - Inspect the failing provider adapter in `packages/providers/src/<provider>.ts`.
   - Update `ProviderSelectorConfig` with secondary and tertiary fallback selectors (prefer `role`, `aria-label`, or data attributes over fragile class names).
   - Save updated HTML sample in `tests/fixtures/providers/<provider>/`.
   - Run tests: `pnpm run test`.

### Scenario B: AI Generated Unparseable / Non-JSON Output
1. **Symptom**: Model output is wrapped in conversational markdown or unescaped backticks.
2. **Fix Procedure**:
   - Enhance the parser in `apps/agent/src/core/orchestrator.ts` to extract JSON from markdown code fences (````json ... ````).
   - If JSON parsing fails, fall back to extracting unified diff patches from ```diff ... ```` blocks.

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
- [ ] Working tree is committed or cleanly staged with a descriptive commit message.
