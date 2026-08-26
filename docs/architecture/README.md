# Architecture Overview

The `web-ai-code-agent` architecture is designed as a distributed, decoupled multi-process system:

```
[ VS Code Extension ] <== IPC / WebSocket ==> [ Local Agent (Core Brain) ]
                                                        │
                                                        ├── [ Action Engine ]
                                                        ├── [ Context Engine ]
                                                        ├── [ Storage (SQLite) ]
                                                        └── [ Playwright Worker ]
                                                                   │
                                                                   └── [ Web AI Adapters ]
```

## Core Subsystems

1. **Extension (`apps/extension`)**: VS Code UI host, command palette integrations, diff viewing, and webviews.
2. **Agent (`apps/agent`)**: Core brain handling session lifecycle, planning, tool dispatching, and orchestration.
3. **Browser Worker (`apps/browser-worker`)**: Playwright automation runtime controlling web browser instances for AI web interactions.
4. **Packages (`packages/*`)**: Reusable domain types, protocol definitions, engine adapters, and storage layers.
