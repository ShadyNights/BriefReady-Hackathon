export const GROQ_CHAT_COMPLETIONS_URL: string;
export const DEFAULT_GROQ_MODEL: string;
export const GROQ_STRICT_JSON_MODELS: readonly string[];

export class GroqProviderError extends Error {
  code: string;
  status?: number;
  retryAfter?: number;
  constructor(message: string, code: string, status?: number, retryAfter?: number);
}

export function getGroqConfig(env?: NodeJS.ProcessEnv | Record<string, string | undefined>): {
  apiKey: string;
  model: string;
  timeoutMs: number;
} | null;

export function buildGroqRequestBody(input: {
  model: string;
  messages: Array<{ role: "system" | "user"; content: string }>;
  schema: Record<string, unknown>;
  maxCompletionTokens?: number;
}): Record<string, unknown>;

export function requestGroqStructuredCompletion(options: {
  apiKey: string;
  model: string;
  messages: Array<{ role: "system" | "user"; content: string }>;
  schema: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<string>;
