# Contributing to Web AI Code Agent

Thank you for your interest in contributing to Web AI Code Agent! This guide will help you get started.

## 📋 Prerequisites

- **Node.js** ≥ 18.0.0
- **pnpm** ≥ 9.0.0 (`npm install -g pnpm`)
- **Git** ≥ 2.30
- **Playwright** (installed automatically via `npx playwright install`)

## 🚀 Development Setup

```bash
# 1. Fork and clone the repository
git clone https://github.com/<your-username>/web-ai-code-agent.git
cd web-ai-code-agent

# 2. Install dependencies
pnpm install

# 3. Build all packages
pnpm run build

# 4. Run tests
pnpm run test

# 5. Run the interactive demo
pnpm run demo
```

## 🏗️ Monorepo Structure

```
web-ai-code-agent/
├── packages/               # Reusable library packages
│   ├── shared/             # Domain models, state machine, event bus
│   ├── protocol/           # Wire protocol, JSON repair engine
│   ├── provider-sdk/       # WebAIProvider interface, mock provider
│   ├── providers/          # ChatGPT, Claude, DeepSeek, Gemini adapters
│   ├── context-engine/     # Secret scanner, context ranker, repo indexer
│   ├── action-engine/      # File tools, terminal tools, git tools
│   ├── storage/            # Local JSON database, audit logging
│   └── config/             # Security policy, permission modes
├── apps/                   # Application entry points
│   ├── agent/              # Core orchestrator brain, safety engine
│   ├── browser-worker/     # Playwright browser session manager
│   └── extension/          # VS Code webview UI
├── bin/                    # CLI entrypoint
├── scripts/                # Build & test scripts
└── docs/                   # Documentation
```

## 📝 Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Purpose |
|--------|---------|
| `feat:` | New feature |
| `fix:` | Bug fix |
| `docs:` | Documentation only |
| `refactor:` | Code change that neither fixes a bug nor adds a feature |
| `test:` | Adding or correcting tests |
| `chore:` | Maintenance tasks (deps, CI, tooling) |
| `perf:` | Performance improvement |
| `security:` | Security-related change |

**Scope** is optional but encouraged: `feat(context-engine): add real filesystem scanning`

## 🌿 Branch Naming

| Pattern | Purpose |
|---------|---------|
| `feat/<description>` | New features |
| `fix/<description>` | Bug fixes |
| `docs/<description>` | Documentation updates |
| `refactor/<description>` | Code refactoring |

## 🔄 Pull Request Process

1. **Fork** the repository and create a branch from `main`.
2. **Make your changes** with clear, conventional commit messages.
3. **Ensure all tests pass**: `pnpm run build && pnpm run test`
4. **Update documentation** if your change affects public APIs or user-facing behavior.
5. **Open a Pull Request** against `main` with a clear description.
6. **Wait for review** — a maintainer will review and provide feedback.

### PR Checklist

- [ ] Code compiles with zero TypeScript errors (`pnpm run build`)
- [ ] All existing tests pass (`pnpm run test`)
- [ ] New functionality has test coverage
- [ ] Documentation is updated for API changes
- [ ] Commit messages follow Conventional Commits
- [ ] No breaking changes without prior discussion

## 🧪 Testing

```bash
# Run the full test suite (14 suites)
pnpm run test

# Run the end-to-end live demo
pnpm run demo
```

## 🔒 Security

If you discover a security vulnerability, please **do not** open a public issue. Instead, follow our [Security Policy](SECURITY.md) for responsible disclosure.

## 📜 License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
