import type { WebAIProvider, ProviderCapabilities, ProviderHealth, ProviderPrompt, ProviderResponse } from './types.js';

export class MockWebAIProvider implements WebAIProvider {
  readonly id = 'mock-provider';
  readonly name = 'Mock Web AI Provider';
  readonly capabilities: ProviderCapabilities = {
    supportsStreaming: true,
    supportsAttachments: true,
    supportsLongContext: true,
    supportsCode: true,
    supportsImages: false,
  };

  private lastPrompt: ProviderPrompt | null = null;
  private mockResponse: string = JSON.stringify({
    summary: 'Mock automated resolution',
    actions: [
      {
        id: 'mock_act_1',
        type: 'file.write',
        path: 'src/mock.ts',
        content: '// Mock generated code\nexport const isMock = true;\n',
        risk: 'medium',
        description: 'Create mock TypeScript file',
      },
    ],
    verification: {
      commands: ['npm test'],
    },
  });

  setMockResponse(response: string | object): void {
    this.mockResponse = typeof response === 'string' ? response : JSON.stringify(response, null, 2);
  }

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      authenticated: true,
      latencyMs: 15,
      message: 'Mock provider ready',
    };
  }

  async openSession(): Promise<void> {}

  async sendPrompt(prompt: ProviderPrompt): Promise<void> {
    this.lastPrompt = prompt;
  }

  async waitForCompletion(_timeoutMs?: number): Promise<void> {}

  async extractResponse(): Promise<ProviderResponse> {
    return {
      providerId: this.id,
      rawText: this.mockResponse,
      durationMs: 120,
      finished: true,
    };
  }

  async closeSession(): Promise<void> {
    this.lastPrompt = null;
  }
}
