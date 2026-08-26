import type {
  WebAIProvider,
  ProviderCapabilities,
  ProviderHealth,
  ProviderPrompt,
  ProviderResponse,
} from './types.js';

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
  private shouldFail = false;
  private failureError = 'Simulated mock provider failure';
  private simulatedLatencyMs = 20;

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
      commands: ['git status'],
    },
  });

  setMockResponse(response: string | object): void {
    this.mockResponse = typeof response === 'string' ? response : JSON.stringify(response, null, 2);
  }

  setSimulatedFailure(shouldFail: boolean, errorMessage = 'Simulated mock provider failure'): void {
    this.shouldFail = shouldFail;
    this.failureError = errorMessage;
  }

  setSimulatedLatency(ms: number): void {
    this.simulatedLatencyMs = ms;
  }

  getLastPrompt(): ProviderPrompt | null {
    return this.lastPrompt;
  }

  async initialize(): Promise<void> {}

  async healthCheck(): Promise<ProviderHealth> {
    if (this.shouldFail) {
      return {
        healthy: false,
        authenticated: false,
        latencyMs: this.simulatedLatencyMs,
        message: this.failureError,
        lastChecked: Date.now(),
      };
    }
    return {
      healthy: true,
      authenticated: true,
      latencyMs: this.simulatedLatencyMs,
      message: 'Mock provider ready',
      lastChecked: Date.now(),
    };
  }

  async openSession(): Promise<void> {
    if (this.shouldFail) {
      throw new Error(this.failureError);
    }
  }

  async sendPrompt(prompt: ProviderPrompt): Promise<void> {
    if (this.shouldFail) {
      throw new Error(this.failureError);
    }
    this.lastPrompt = prompt;
  }

  async waitForCompletion(timeoutMs = 5000): Promise<void> {
    if (this.shouldFail) {
      throw new Error(this.failureError);
    }
    if (this.simulatedLatencyMs > timeoutMs) {
      throw new Error(`Timeout exceeded waiting for mock completion (${timeoutMs}ms)`);
    }
    await new Promise((resolve) => setTimeout(resolve, this.simulatedLatencyMs));
  }

  async extractResponse(): Promise<ProviderResponse> {
    if (this.shouldFail) {
      throw new Error(this.failureError);
    }
    return {
      providerId: this.id,
      rawText: this.mockResponse,
      durationMs: this.simulatedLatencyMs,
      finished: true,
      tokenEstimate: Math.round(this.mockResponse.length / 4),
      modelUsed: 'mock-v1',
    };
  }

  async *streamResponse(): AsyncIterable<string> {
    if (this.shouldFail) {
      throw new Error(this.failureError);
    }
    const words = this.mockResponse.split(' ');
    for (const word of words) {
      yield word + ' ';
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }

  async closeSession(): Promise<void> {
    this.lastPrompt = null;
  }
}
