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

## 🗺️ 3. Modular Implementation Roadmap (Part-by-Part)

### Part 1: Shared Domain & IPC Protocol
- **Status**: ✅ Baseline Implemented
- **Files**: `packages/shared`, `packages/protocol`
- **Next Enhancements**:
  - Add streaming token events (`stream.delta`, `stream.finish`).
  - Add multi-file patch unified diff serialization.

### Part 2: Context Engine & Secret Protection
- **Status**: ✅ Baseline Implemented
- **Files**: `packages/context-engine`
- **Next Enhancements**:
  - Add AST-based symbol reference graph using TypeScript Compiler API.
  - Implement token budgeting (truncate large files to top 150 relevant lines around cursor/diagnostics).

### Part 3: Action Engine & Safe Execution
- **Status**: ✅ Baseline Implemented
- **Files**: `packages/action-engine`
- **Next Enhancements**:
  - Implement unified diff 3-way fuzzy patching for partial file edits.
  - Add interactive command whitelist/blacklist policy verification.

### Part 4: Web AI Provider Adapters & Selectors
- **Status**: ✅ Baseline Implemented
- **Files**: `packages/provider-sdk`, `packages/providers`
- **Next Enhancements**:
  - Fill out resilient multi-selector fallbacks for ChatGPT, DeepSeek, Gemini, and Claude.
  - Add DOM parser unit tests against `tests/fixtures/providers/*`.

### Part 5: Agent Core Brain & Lifecycle Orchestration
- **Status**: ✅ Baseline Implemented
- **Files**: `apps/agent`
- **Next Enhancements**:
  - Wire the 15-state orchestrator (`CREATED` -> `ANALYZING` -> `COLLECTING_CONTEXT` -> `PLANNING` -> `SELECTING_PROVIDER` -> `SENDING` -> `WAITING_RESPONSE` -> `PARSING` -> `VALIDATING` -> `AWAITING_APPROVAL` -> `EXECUTING` -> `VERIFYING` -> `COMPLETED`).
  - Implement autonomous retry loop (e.g. if verification tests fail, re-feed error to model for up to 3 iterations).

### Part 6: Playwright Browser Worker Daemon
- **Status**: ✅ Baseline Implemented
- **Files**: `apps/browser-worker`
- **Next Enhancements**:
  - Implement persistent browser profile storage so the user only logs in once.
  - Add streaming mutation observers for real-time response capture.

### Part 7: VS Code Extension & Webview UI
- **Status**: ✅ Baseline Implemented
- **Files**: `apps/extension`
- **Next Enhancements**:
  - Connect Extension to Agent via WebSocket / local HTTP IPC on `127.0.0.1:4100`.
  - Build interactive diff preview panel with "Accept Patch" / "Reject" buttons.

### Part 8: Local Storage & Audit Logging
- **Status**: ✅ Baseline Implemented
- **Files**: `packages/storage`
- **Next Enhancements**:
  - Add audit export CLI to inspect all actions executed during a coding session.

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
   - If JSON parsing fails, fall back to extracting unified diff patches from ````diff ... ```` blocks.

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
