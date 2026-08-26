# Architecture Overview

This document outlines the architecture of the Web AI Code Agent platform. It is a TypeScript PNPM monorepo that operates entirely local-first, providing a privacy-preserving VS Code coding agent platform by using Playwright to interact with web AI providers.

## System Overview

```mermaid
graph TD
    Extension[apps/extension] --> Protocol[packages/protocol]
    Agent[apps/agent] --> Protocol
    Browser[apps/browser-worker] --> Protocol
    
    Extension --> Agent
    Agent --> Browser
    
    Agent --> Config[packages/config]
    Agent --> Context[packages/context-engine]
    Agent --> Action[packages/action-engine]
    Agent --> Storage[packages/storage]
    Agent --> Providers[packages/providers]
    
    Browser --> ProviderSDK[packages/provider-sdk]
    Providers --> ProviderSDK
    
    Action --> Shared[packages/shared]
    Context --> Shared
    Protocol --> Shared
```

## Task Lifecycle

Tasks pass through a strict 16-state lifecycle via a strongly-typed state machine.

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> ANALYZING
    ANALYZING --> COLLECTING_CONTEXT
    COLLECTING_CONTEXT --> PLANNING
    PLANNING --> SELECTING_PROVIDER
    SELECTING_PROVIDER --> SENDING
    SENDING --> WAITING_RESPONSE
    WAITING_RESPONSE --> PARSING
    PARSING --> VALIDATING
    VALIDATING --> AWAITING_APPROVAL
    AWAITING_APPROVAL --> EXECUTING
    EXECUTING --> VERIFYING
    VERIFYING --> COMPLETED
    VERIFYING --> FAILED
    VERIFYING --> RETRYING
    RETRYING --> ANALYZING
    
    FAILED --> [*]
    COMPLETED --> [*]
    
    state "Any State" as Any
    Any --> CANCELLED
    CANCELLED --> [*]
```

## IPC Protocol Flow

```mermaid
sequenceDiagram
    participant Ext as Extension (VS Code)
    participant Brain as Agent Brain
    participant BW as Browser Worker
    participant Web as Web AI (via Playwright)

    Ext->>Brain: TaskRequest(prompt)
    Brain->>Ext: TaskStatusUpdate(CREATED)
    Brain->>Brain: Context Analysis & Planning
    Brain->>BW: ProviderRequest(provider, payload)
    BW->>Web: Playwright Actions (Navigate, Fill, Click)
    Web-->>BW: Streaming Response
    BW-->>Brain: ProviderResponseStream(chunk)
    Brain-->>Ext: TaskStatusUpdate(WAITING_RESPONSE)
    Brain->>Brain: Parse & Validate Actions
    Brain->>Ext: TaskStatusUpdate(AWAITING_APPROVAL)
    Ext->>Brain: UserApproval(true)
    Brain->>Brain: Execute Tool Actions
    Brain->>Ext: TaskStatusUpdate(COMPLETED)
```

## Package Responsibility Matrix

| Package | Responsibility |
| --- | --- |
| `packages/shared` | Domain models, 16-state task lifecycle state machine, typed event bus |
| `packages/protocol` | Versioned JSON IPC wire protocol, message serialization, JSON repair engine |
| `packages/provider-sdk` | `WebAIProvider` interface, `MockWebAIProvider` |
| `packages/providers` | ChatGPT, Claude, DeepSeek, Gemini web adapters |
| `packages/context-engine` | Secret scanner, context ranker, repo indexer (AST symbol map) |
| `packages/action-engine` | File tools (ACI search/replace), terminal tools (risk classifier), git tools |
| `packages/storage` | Local JSON database with atomic writes and audit logging |
| `packages/config` | Security policy config, permission modes |
| `apps/agent` | Core orchestrator brain with Reflexion loop, model router, safety engine |
| `apps/browser-worker` | Playwright browser session manager |
| `apps/extension` | VS Code webview UI panel |

## Key Design Decisions

1. **Local-First & Privacy-Preserving**: No API keys are stored or sent to remote servers except via direct browser sessions. Your IP and session authenticate you.
2. **Reflexion Loop**: The agent continuously evaluates its outputs and execution results, falling back to RETRYING state on failure.
3. **ACI Search/Replace**: File editing uses an Advanced Code Insertion (ACI) algorithm rather than unified diffs, making it more resilient to slight hallucinations.
4. **Secret Redaction**: `context-engine` aggressively scans for secrets and redacts them *before* any text hits the browser worker.
