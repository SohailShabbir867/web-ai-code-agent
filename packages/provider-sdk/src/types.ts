export interface ProviderCapabilities {
  supportsStreaming: boolean;
  supportsAttachments: boolean;
  supportsLongContext: boolean;
  supportsCode: boolean;
  supportsImages: boolean;
}

export interface ProviderHealth {
  healthy: boolean;
  authenticated: boolean;
  latencyMs?: number;
  message?: string;
  lastChecked?: number;
}

export interface ContextFileAttachment {
  filePath: string;
  content: string;
  sizeBytes?: number;
}

export interface ProviderPrompt {
  taskId: string;
  systemPrompt?: string;
  userPrompt: string;
  contextSnippets?: ContextFileAttachment[];
  timeoutMs?: number;
}

export interface ProviderResponse {
  providerId: string;
  rawText: string;
  durationMs: number;
  finished: boolean;
  tokenEstimate?: number;
  modelUsed?: string;
}

export interface WebAIProvider {
  readonly id: string;
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  initialize(): Promise<void>;
  healthCheck(): Promise<ProviderHealth>;
  openSession(): Promise<void>;
  sendPrompt(prompt: ProviderPrompt): Promise<void>;
  waitForCompletion(timeoutMs?: number): Promise<void>;
  extractResponse(): Promise<ProviderResponse>;
  streamResponse?(): AsyncIterable<string>;
  closeSession(): Promise<void>;
}
