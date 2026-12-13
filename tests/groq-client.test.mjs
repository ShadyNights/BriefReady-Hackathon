import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_GROQ_MODEL,
  GROQ_CHAT_COMPLETIONS_URL,
  GROQ_STRICT_JSON_MODELS,
  GroqProviderError,
  getGroqConfig,
  buildGroqRequestBody,
  requestGroqStructuredCompletion
} from "../src/lib/groq-client.mjs";

const schema = {
  type: "object",
  properties: { ok: { type: "boolean" } },
  required: ["ok"],
  additionalProperties: false
};
const messages = [{ role: "system", content: "Return JSON." }, { role: "user", content: "Test." }];
const mockResponse = (payload, status = 200, headers = {}) => new Response(JSON.stringify(payload), {
  status,
  headers: { "content-type": "application/json", ...headers }
});

 test("Groq config defaults to the production GPT-OSS 20B strict-output model", () => {
  const config = getGroqConfig({ GROQ_API_KEY: " secret " });
  assert.equal(config.apiKey, "secret");
  assert.equal(config.model, "openai/gpt-oss-20b");
  assert.equal(config.timeoutMs, 30000);
  assert.equal(DEFAULT_GROQ_MODEL, "openai/gpt-oss-20b");
});

test("Groq config returns null without an API key", () => {
  assert.equal(getGroqConfig({}), null);
});

test("Groq config rejects models that are not allow-listed for strict JSON Schema", () => {
  assert.throws(() => getGroqConfig({ GROQ_API_KEY: "secret", GROQ_MODEL: "some-unverified-model" }), (error) => {
    assert.ok(error instanceof GroqProviderError);
    assert.equal(error.code, "GROQ_MODEL_UNSUPPORTED");
    return true;
  });
});

test("Groq config clamps the provider timeout to the documented bounds", () => {
  assert.equal(getGroqConfig({ GROQ_API_KEY: "x", BRIEFREADY_PROVIDER_TIMEOUT_MS: "1000" }).timeoutMs, 5000);
  assert.equal(getGroqConfig({ GROQ_API_KEY: "x", BRIEFREADY_PROVIDER_TIMEOUT_MS: "999999" }).timeoutMs, 60000);
  assert.equal(getGroqConfig({ GROQ_API_KEY: "x", BRIEFREADY_PROVIDER_TIMEOUT_MS: "invalid" }).timeoutMs, 30000);
});

test("strict-output model allow-list contains only Groq documented strict JSON models", () => {
  assert.deepEqual(GROQ_STRICT_JSON_MODELS, [
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "meta-models/muse-spark-open"
  ]);
});

test("Groq request body uses the documented endpoint shape and strict JSON Schema", () => {
  const body = buildGroqRequestBody({ model: DEFAULT_GROQ_MODEL, messages, schema });
  assert.equal(GROQ_CHAT_COMPLETIONS_URL, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(body.model, DEFAULT_GROQ_MODEL);
  assert.equal(body.max_completion_tokens, 4500);
  assert.deepEqual(body.messages, messages);
  assert.deepEqual(body.response_format, {
    type: "json_schema",
    json_schema: { name: "briefready_requirement_analysis", strict: true, schema }
  });
  assert.equal(Object.hasOwn(body, "max_tokens"), false);
  assert.equal(Object.hasOwn(body, "temperature"), false);
});

test("Groq request body rejects an unsupported model and invalid completion-token limit", () => {
  assert.throws(() => buildGroqRequestBody({ model: "llama-unsupported", messages, schema }), /does not support/);
  assert.throws(() => buildGroqRequestBody({ model: DEFAULT_GROQ_MODEL, messages, schema, maxCompletionTokens: 10 }), /token limit/);
});

test("Groq structured completion sends the server-side key and returns message content", async () => {
  let capturedUrl;
  let capturedInit;
  const fetchImpl = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return mockResponse({ choices: [{ finish_reason: "stop", message: { content: "{\"ok\":true}" } }] });
  };
  const content = await requestGroqStructuredCompletion({ apiKey: "groq-secret", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl });
  assert.equal(content, "{\"ok\":true}");
  assert.equal(capturedUrl, GROQ_CHAT_COMPLETIONS_URL);
  assert.equal(capturedInit.method, "POST");
  assert.equal(capturedInit.headers.Authorization, "Bearer groq-secret");
  assert.equal(capturedInit.cache, "no-store");
  assert.equal(JSON.parse(capturedInit.body).model, DEFAULT_GROQ_MODEL);
});

test("Groq authentication failures return a safe actionable error", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "bad", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({}, 401) }),
    (error) => error.code === "GROQ_AUTH_FAILED" && /GROQ_API_KEY/.test(error.message)
  );
});

test("Groq rate limits expose a bounded Retry-After hint", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({}, 429, { "retry-after": "7" }) }),
    (error) => error.code === "GROQ_RATE_LIMITED" && error.retryAfter === 7 && /7 seconds/.test(error.message)
  );
});

test("Groq bad-request failures identify model or structured-output compatibility", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({}, 400) }),
    (error) => error.code === "GROQ_BAD_REQUEST" && /Structured Outputs/.test(error.message)
  );
});

test("Groq refusal is surfaced instead of being treated as an empty successful result", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({ choices: [{ message: { refusal: "Refused", content: "" } }] }) }),
    (error) => error.code === "GROQ_REFUSAL"
  );
});

test("Groq truncated completion is rejected", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({ choices: [{ finish_reason: "length", message: { content: "{}" } }] }) }),
    (error) => error.code === "GROQ_OUTPUT_TRUNCATED"
  );
});

test("Groq empty response is rejected", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => mockResponse({ choices: [{ message: { content: " " } }] }) }),
    (error) => error.code === "GROQ_EMPTY_RESPONSE"
  );
});

test("Groq malformed response JSON is rejected", async () => {
  const fetchImpl = async () => new Response("not-json", { status: 200 });
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl }),
    (error) => error.code === "GROQ_INVALID_RESPONSE"
  );
});

test("Groq oversized response body is rejected", async () => {
  const large = "x".repeat(270 * 1024);
  const fetchImpl = async () => new Response(JSON.stringify({ choices: [{ message: { content: large } }] }), { status: 200 });
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl }),
    (error) => error.code === "GROQ_RESPONSE_TOO_LARGE"
  );
});

test("Groq caller cancellation is propagated as AbortError", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, signal: controller.signal, fetchImpl: async () => mockResponse({}) }),
    (error) => error.name === "AbortError"
  );
});

test("Groq network errors do not expose internal fetch details", async () => {
  await assert.rejects(
    () => requestGroqStructuredCompletion({ apiKey: "key", model: DEFAULT_GROQ_MODEL, messages, schema, fetchImpl: async () => { throw new Error("socket path and sensitive stack"); } }),
    (error) => error.code === "GROQ_NETWORK_ERROR" && !error.message.includes("socket path")
  );
});
