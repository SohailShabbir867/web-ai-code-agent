# Local Development Guide

## Prerequisites
- Node.js >= 18
- pnpm >= 8
- Git
- Playwright browsers installed locally

## Setup Instructions

1. Clone the repository:
   ```bash
   git clone https://github.com/web-ai-code-agent/web-ai-code-agent.git
   cd web-ai-code-agent
   ```
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Install Playwright browsers:
   ```bash
   npx playwright install chromium
   ```
4. Build the monorepo:
   ```bash
   pnpm run build
   ```

## Monorepo Structure

We use a standard PNPM workspace structure:
- `apps/` - Executable applications (VS Code extension, Agent, Browser Worker)
- `packages/` - Shared libraries and modules

## Running the Demo

To test the agent locally without VS Code:
```bash
cd apps/agent
pnpm run start:dev
```
This boots the `Agent` and `Browser Worker`.

To launch the VS Code Extension Extension Development Host:
- Open the project in VS Code.
- Press `F5` to run the "Run Extension" launch configuration.

## Adding a New Package

1. Create a folder in `packages/`: `mkdir packages/my-new-package`
2. Initialize `package.json`: `cd packages/my-new-package && pnpm init`
3. Update the `name` to `@web-ai/my-new-package`.
4. Add it as a dependency in another workspace:
   ```bash
   pnpm add @web-ai/my-new-package --filter @web-ai/agent
   ```

## Debugging Tips
- **Playwright Debugging**: Set `PWDEBUG=1` to run the browser worker with the Playwright inspector.
- **Agent Logs**: The agent uses standard Winston logging. Logs are output to `apps/agent/logs/agent.log`.
