/**
 * Minimal server-only Groq REST client.
 * Uses Groq's OpenAI-compatible Chat Completions endpoint without exposing a
 * provider SDK or credential to browser code.
 */

export const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
export const GROQ_STRICT_JSON_MODELS = Object.freeze([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "meta-models/muse-spark-open"
]);

const MAX_PROVIDER_RESPONSE_BYTES = 256 * 1024;

export class GroqProviderError extends Error {
  /** @param {string} message @param {string} code @param {number} [status] @param {number} [retryAfter] */
  constructor(message, code, status, retryAfter) {
    super(message);
    this.name = "GroqProviderError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/** @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env] */
export function getGroqConfig(env = process.env) {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const model = (env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();
  if (!GROQ_STRICT_JSON_MODELS.includes(model)) {
    throw new GroqProviderError(
      `The configured Groq model (${model || "empty"}) is not in BriefReady's allow-list for strict JSON Schema output. Choose one of: ${GROQ_STRICT_JSON_MODELS.join(", ")}.`,
      "GROQ_MODEL_UNSUPPORTED",
      500
    );
  }

  const requestedTimeout = Number(env.BRIEFREADY_PROVIDER_TIMEOUT_MS || 30000);
  const timeoutMs = Number.isFinite(requestedTimeout)
    ? Math.min(Math.max(Math.floor(requestedTimeout), 5000), 60000)
    : 30000;

  return { apiKey, model, timeoutMs };
}

/** @param {{ model: string, messages: Array<{role: "system" | "user", content: string}>, schema: Record<string, unknown>, maxCompletionTokens?: number }} input */
export function buildGroqRequestBody({ model, messages, schema, maxCompletionTokens = 4500 }) {
  if (!GROQ_STRICT_JSON_MODELS.includes(model)) {
    throw new GroqProviderError("The selected Groq model does not support BriefReady strict JSON output.", "GROQ_MODEL_UNSUPPORTED", 500);
  }
  if (!Number.isInteger(maxCompletionTokens) || maxCompletionTokens < 256 || maxCompletionTokens > 16_384) {
    throw new GroqProviderError("The configured Groq completion-token limit is invalid.", "GROQ_INVALID_CONFIG", 500);
  }

  return {
    model,
    messages,
    max_completion_tokens: maxCompletionTokens,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "briefready_requirement_analysis",
        strict: true,
        schema
      }
    }
  };
}

/** @param {Response} response @param {number} maxBytes */
async function readResponseTextLimited(response, maxBytes = MAX_PROVIDER_RESPONSE_BYTES) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("Groq response exceeded the configured size limit.");
        throw new GroqProviderError("Groq returned a response larger than BriefReady allows.", "GROQ_RESPONSE_TOO_LARGE", 502);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(combined);
  } catch {
    throw new GroqProviderError("Groq returned a response that was not valid UTF-8.", "GROQ_INVALID_UTF8", 502);
  }
}

/** @param {string | null} value */
function parseRetryAfter(value) {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(Math.ceil(seconds), 3600);
  const date = Date.parse(value);
  if (!Number.isFinite(date)) return undefined;
  return Math.min(Math.max(Math.ceil((date - Date.now()) / 1000), 0), 3600);
}

/**
 * @param {{ apiKey: string, model: string, messages: Array<{role: "system" | "user", content: string}>, schema: Record<string, unknown>, signal?: AbortSignal, timeoutMs?: number, fetchImpl?: typeof fetch }} options
 */
export async function requestGroqStructuredCompletion(options) {
  const {
    apiKey,
    model,
    messages,
    schema,
    signal: callerSignal,
    timeoutMs = 30000,
    fetchImpl = fetch
  } = options;

  if (!apiKey?.trim()) throw new GroqProviderError("GROQ_API_KEY is not configured.", "GROQ_NOT_CONFIGURED", 503);
  if (!GROQ_STRICT_JSON_MODELS.includes(model)) {
    throw new GroqProviderError("The selected Groq model does not support strict JSON Schema output in this application.", "GROQ_MODEL_UNSUPPORTED", 500);
  }
  if (callerSignal?.aborted) {
    const error = new Error("The analysis request was cancelled.");
    error.name = "AbortError";
    throw error;
  }

  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
  const boundedTimeout = Number.isFinite(timeoutMs) ? Math.min(Math.max(timeoutMs, 5000), 60000) : 30000;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Groq provider timeout"));
  }, boundedTimeout);

  try {
    const body = buildGroqRequestBody({ model, messages, schema });
    const response = await fetchImpl(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      const retryAfter = response.status === 429 ? parseRetryAfter(response.headers.get("retry-after")) : undefined;
      if (response.status === 401 || response.status === 403) {
        throw new GroqProviderError("Groq rejected the configured API key. Verify GROQ_API_KEY in the server environment.", "GROQ_AUTH_FAILED", response.status);
      }
      if (response.status === 429) {
        const suffix = retryAfter === undefined ? "" : ` Retry after approximately ${retryAfter} seconds.`;
        throw new GroqProviderError(`Groq rate limit or account quota was reached.${suffix}`, "GROQ_RATE_LIMITED", 429, retryAfter);
      }
      if (response.status === 400) {
        throw new GroqProviderError("Groq rejected the request. Verify the selected model and strict Structured Outputs compatibility.", "GROQ_BAD_REQUEST", 400);
      }
      if (response.status === 413) {
        throw new GroqProviderError("Groq rejected the request because its input was too large.", "GROQ_INPUT_TOO_LARGE", 413);
      }
      throw new GroqProviderError(`Groq could not complete the analysis (HTTP ${response.status}). Try again shortly.`, "GROQ_UPSTREAM_FAILURE", response.status);
    }

    let payload;
    try {
      payload = JSON.parse(await readResponseTextLimited(response));
    } catch (error) {
      if (error instanceof GroqProviderError) throw error;
      throw new GroqProviderError("Groq returned an unreadable API response.", "GROQ_INVALID_RESPONSE", 502);
    }

    const choice = payload?.choices?.[0];
    const message = choice?.message;
    if (message?.refusal) {
      throw new GroqProviderError("Groq declined to analyse this request. Review the input and try again.", "GROQ_REFUSAL", 502);
    }
    if (choice?.finish_reason === "length") {
      throw new GroqProviderError("Groq reached the completion-token limit before finishing the analysis. Shorten the request and try again.", "GROQ_OUTPUT_TRUNCATED", 502);
    }
    if (typeof message?.content !== "string" || !message.content.trim()) {
      throw new GroqProviderError("Groq returned an empty or incomplete analysis.", "GROQ_EMPTY_RESPONSE", 502);
    }
    return message.content;
  } catch (error) {
    if (callerSignal?.aborted) {
      const cancelled = new Error("The analysis request was cancelled by the user.");
      cancelled.name = "AbortError";
      throw cancelled;
    }
    if (timedOut || (error instanceof Error && error.name === "AbortError")) {
      throw new GroqProviderError("Groq analysis timed out. Your original request is still available; please retry.", "GROQ_TIMEOUT", 504);
    }
    if (error instanceof GroqProviderError) throw error;
    throw new GroqProviderError("Groq could not be reached. Check server connectivity and try again.", "GROQ_NETWORK_ERROR", 502);
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", abortFromCaller);
  }
}
