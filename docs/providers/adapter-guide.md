# AI Provider Adapter Guide

This guide details how to implement and register AI Web adapters within `packages/providers`.

## Adapter Interface

Each adapter implements the `ProviderAdapter` interface defined in `packages/provider-sdk`:

- `chatgpt.ts`: ChatGPT web interface automation
- `deepseek.ts`: DeepSeek web interface automation
- `gemini.ts`: Google Gemini web interface automation
- `claude.ts`: Anthropic Claude web interface automation
