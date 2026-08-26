# API Reference

## `packages/shared`

### `TaskStateMachine`
Manages the 16-state task lifecycle.
- **Methods**:
  - `transition(newState: TaskState): boolean`
  - `getCurrentState(): TaskState`
  - `canTransitionTo(state: TaskState): boolean`
- **Usage**:
  ```typescript
  const sm = new TaskStateMachine();
  sm.transition('ANALYZING');
  ```

## `packages/protocol`

### `MessageSerializer`
Handles serialization and JSON repair.
- **Methods**:
  - `serialize(payload: unknown): string`
  - `deserialize<T>(raw: string): T`
  - `repairJson(malformed: string): string`

## `packages/provider-sdk`

### `WebAIProvider` (Interface)
Base interface for all web providers.
- **Methods**:
  - `init(page: Page): Promise<void>`
  - `isLoggedIn(page: Page): Promise<boolean>`
  - `sendPrompt(page: Page, prompt: string): Promise<void>`

## `packages/context-engine`

### `SecretScanner`
Redacts sensitive information.
- **Methods**:
  - `scanAndRedact(text: string): string`
- **Usage**:
  ```typescript
  const scanner = new SecretScanner();
  const safeText = scanner.scanAndRedact("my password is Password123");
  ```

### `RepoIndexer`
Builds AST symbol maps.
- **Methods**:
  - `indexWorkspace(rootPath: string): Promise<SymbolMap>`

## `packages/action-engine`

### `FileTools`
Executes ACI operations safely.
- **Methods**:
  - `readFile(path: string): Promise<string>`
  - `replaceContent(path: string, search: string, replace: string): Promise<boolean>`

### `TerminalTools`
- **Methods**:
  - `runCommand(cmd: string): Promise<CommandResult>`
  - `classifyRisk(cmd: string): RiskLevel`

## `apps/agent`

### `AgentBrain`
Orchestrator for the Reflexion loop.
- **Constructor**: `new AgentBrain(config: AgentConfig)`
- **Methods**:
  - `startTask(prompt: string): Promise<void>`
  - `processProviderResponse(response: string): Promise<void>`
