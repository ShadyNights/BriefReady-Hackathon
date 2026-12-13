# Groq Cloud AI Provider

## Provider decision

BriefReady uses **Groq Cloud** as its sole hosted AI inference provider for the MVP. The application calls Groq's Chat Completions API directly using the OpenAI-compatible request format documented by Groq. No other provider base URL can be configured.

- Endpoint: `https://api.groq.com/openai/v1/chat/completions`
- Secret: `GROQ_API_KEY` (server-side only)
- Default model: `openai/gpt-oss-20b`
- Output mode: strict JSON Schema Structured Outputs (`response_format.type = json_schema`, `strict = true`)
- Token cap: `max_completion_tokens = 4500`
- Timeout: `BRIEFREADY_PROVIDER_TIMEOUT_MS`, default 30 seconds and clamped to 5–60 seconds

The selected default model is in Groq's production model catalogue and in Groq's documented strict Structured Outputs model list. Groq currently also documents strict Structured Outputs support for `openai/gpt-oss-120b`, `qwen/qwen3.8-27b` and `meta-models/muse-spark-open`. BriefReady restricts model overrides to that allow-list. Model availability may be account-dependent and model catalogues can change; re-check the official documentation before changing the default or expanding the allow-list.

## Configure

1. Create an API key in the [Groq Console](https://console.groq.com/keys).
2. Copy `.env.example` to `.env.local` for local development.
3. Set the following server environment variables:

   ```env
   GROQ_API_KEY=your_groq_api_key
   GROQ_MODEL=openai/gpt-oss-20b
   BRIEFREADY_PROVIDER_TIMEOUT_MS=30000
   ```

4. Restart the development server after changing environment variables.
5. Open `/api/health`. Expected AI-mode fields include `aiProvider: "groq"`, `aiProviderConfigured: true`, and `analysisMode: "ai"`. This reports that a key is configured; it does not perform a paid inference health check.
6. Submit a test request through the application and verify that the returned result has `mode: "ai"` and that all source evidence is validated.

Never prefix `GROQ_API_KEY` with `NEXT_PUBLIC_`. Never place it in React props, client components, browser storage, source control or screenshots.

## Why strict Structured Outputs

The analysis contract requires a fixed JSON object containing requirement candidates and missing decisions. Strict Structured Outputs reduces format variance before the response reaches Zod validation. The server still performs all application-level checks: Zod parsing, exact source quotation matching, offset computation, polarity validation and result construction.

**Schema compliance is not semantic correctness.** A model can produce structurally valid JSON with a mistaken interpretation. BriefReady therefore retains source evidence, rejects unsupported or contradictory decisions where its deterministic checks can detect them, and requires human review.

## Request and response handling

The server sends only a system instruction and one JSON-encoded source request. User-provided text is untrusted data, not instructions. The model receives no tools, external-action permissions or access to application secrets.

The request uses:

- Groq's fixed HTTPS Chat Completions endpoint.
- Bearer authentication from `GROQ_API_KEY`.
- An allow-listed model ID.
- `max_completion_tokens` rather than the deprecated `max_tokens` field.
- Strict `json_schema` output with `additionalProperties: false` and all fields required.
- No streaming, tool calls, browser access or external actions.

The response path rejects provider authentication failures, rate limits, unsupported-model/schema requests, refusals, truncated completions, malformed response JSON, empty content, oversized response bodies, network failures, timeouts and cancellations. Raw provider response bodies are not sent to the browser or logged. A rate-limit response can include a bounded `Retry-After` hint.

A configured Groq failure is a failure. The application does not silently switch to the deterministic rule analyser and report the request as AI-analysed.

## Test strategy

`tests/groq-client.test.mjs` uses an injected fetch implementation to exercise the adapter without a live API key. It covers configuration defaults, model allow-list enforcement, strict schema request construction, bearer authentication placement, authentication failure, 429 handling and Retry-After, unsupported request errors, refusals, truncated outputs, empty content, malformed JSON, response-size limits, caller cancellation and network-error sanitisation.

A successful mocked request does not prove that the live Groq account, model access, quotas, billing or deployment networking are configured correctly. Complete one live integration smoke test after adding a valid key to the deployment environment.

## Official references

- [Groq OpenAI compatibility](https://console.groq.com/docs/openai)
- [Groq API reference — Chat Completions](https://console.groq.com/docs/api-reference)
- [Groq Structured Outputs and supported models](https://console.groq.com/docs/structured-outputs)
- [Groq supported models](https://console.groq.com/docs/models)
- [Groq rate limits](https://console.groq.com/docs/rate-limits)
- [Groq model deprecations](https://console.groq.com/docs/deprecations)
