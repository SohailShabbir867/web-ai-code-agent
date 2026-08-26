# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-08-26

### Added

- **Core Architecture**: 12-package TypeScript PNPM monorepo with composite project references
- **16-State Task Lifecycle**: Full state machine with `CREATED → ANALYZING → COLLECTING_CONTEXT → PLANNING → SELECTING_PROVIDER → SENDING → WAITING_RESPONSE → PARSING → VALIDATING → AWAITING_APPROVAL → EXECUTING → VERIFYING → COMPLETED/FAILED/RETRYING/CANCELLED`
- **Typed Event Bus**: Strongly-typed publish/subscribe system with wildcards, `once()`, `waitFor()`, and event piping
- **Wire Protocol**: Versioned JSON IPC protocol for Extension ↔ Agent ↔ Browser Worker communication
- **JSON Repair Engine**: String-aware LLM output parser with boundary detection, trailing comma removal, and fenced code block extraction
- **Provider SDK**: `WebAIProvider` interface with MockWebAIProvider for testing
- **Web AI Adapters**: Playwright-based adapters for ChatGPT, Claude, DeepSeek, and Gemini with multi-selector fallback chains
- **Context Engine**: Real filesystem scanning with secret redaction, context ranking, token budgeting, and AST-based repo indexer
- **Action Engine**: File tools (ACI search/replace patching), terminal tools (4-tier risk classifier), and git tools (checkpoint/rollback)
- **Safety Engine**: 4 permission modes (READ_ONLY, SUGGEST, INTERACTIVE, TRUSTED), workspace sandboxing, destructive command approval enforcement
- **Storage**: Local JSON database with atomic writes (promise-queue mutex), ENOENT-safe initialization, and structured audit logging
- **Config**: Deep-mergeable application config with per-provider field-level overrides
- **Reflexion Loop**: Self-healing agent with verbal reinforcement for iterative error correction
- **CLI**: Interactive REPL with `--help`, `--version`, `--health`, `--history`, `--provider` flags, and graceful shutdown (SIGINT/SIGTERM handlers)
- **VS Code Extension**: Webview chat panel with Content Security Policy
- **Docker Support**: Multi-stage Dockerfile with Playwright and docker-compose.yml
- **CI/CD**: GitHub Actions workflows for CI (Node 18/20/22 matrix) and Release (auto GitHub Releases)
- **Test Suite**: 14 automated test suites covering all 16 modular subsystems
- **E2E Demo**: Full lifecycle simulation runner validating all subsystems end-to-end

### Security

- Verification commands from AI output validated through SafetyEngine before execution
- `requireApprovalForDestructiveTerminal` and `allowOutsideWorkspace` policies enforced
- Path traversal detection blocking `..`, absolute paths when outside-workspace is disabled
- Secret scanner regex `lastIndex` state reset between invocations
- Content Security Policy added to VS Code webview preventing XSS
- Terminal risk classifier operator precedence fixed for compound `&&`/`||` conditions

### Fixed

- Database `init()` no longer silently overwrites corrupted JSON files — distinguishes `ENOENT` from parse errors
- Database `save()` race condition resolved with promise-queue mutex and unique temp filenames
- JSON repair `repairJSON()` now matches closing delimiter type to opening character
- JSON repair trailing comma regex replaced with string-aware state machine
- Config `mergeAppConfig()` deep-merges individual provider fields instead of shallow replacement
- `once()` event listener cleanup correctly removes wrapped handlers
- Browser `activePagesCount` leak fixed with new `closePage()` method
- State count documentation corrected from "15-State" to "16-State" across all files
