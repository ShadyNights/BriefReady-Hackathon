# BriefReady Security and Privacy Notes

## Data handled

- Original project request text.
- Structured requirement output and exact source phrases.
- User edits to the brief, checklist and questions while the browser session remains active.
- Minimal operational status, timestamps and error information. Request bodies and evidence quotations must not be logged.

## Processing modes

### Rule-based demo mode

When `GROQ_API_KEY` is absent, the server applies deterministic patterns to the source request. No LLM API call is made. The UI labels this as rule-based demo analysis; this mode is useful for smoke testing and simple phrases but is not equivalent to contextual model analysis.

### AI-assisted mode

When `GROQ_API_KEY` exists, the entire request text is sent to the Groq Cloud Chat Completions endpoint. The team must read and accept Groq's retention, training, subprocessor, regional processing and security terms before enabling it for real client content.

## Controls in this release

- API credentials stay server-side.
- Input is schema-validated and read through an enforced streamed 48 KiB JSON body limit, independent of `Content-Length`.
- The API checks same-origin/fetch metadata and has a bounded process-local request throttle. Client identity is taken only from a configured allow-listed proxy header; the hosting proxy must overwrite it.
- Groq requests have a bounded timeout, a 256 KiB response-body ceiling and browser/request cancellation propagation.
- Prompt text clearly marks user content as untrusted source data.
- The model receives no tools or external action permissions.
- Output structure is validated with Zod.
- Each Confirmed/Unclear quote must be an exact source substring; offsets and polarity are calculated server-side. Repeated phrases with conflicting source polarity require a longer quote or are rejected.
- Model errors and evidence-validation failures do not become successful results.
- Text is rendered through ordinary React text controls rather than interpreted as raw HTML.
- Responses are marked `no-store`.
- Security response headers are configured.
- No request text is persisted in an application database or normal application logs.

## Deployment requirements before public use

1. Use HTTPS and keep the provider key only in the host's encrypted environment-variable store.
2. Add edge/platform rate limiting and provider spend alerts.
3. Review provider data processing terms and publish an accurate privacy notice.
4. Confirm the legal basis and obligations applicable under the DPDP Act/Rules and other relevant laws.
5. Configure monitoring so request bodies, secrets and source quotations are not captured.
6. Run dependency vulnerability checks and update dependencies on a controlled schedule.
7. Verify that deployment logs do not contain secrets or submitted request content.
8. Test prompt-injection inputs and ensure the content is analysed, not followed as an instruction.
9. Add a production CSP after validating the deployed Next.js asset and script requirements.
10. Confirm `BRIEFREADY_CLIENT_IP_HEADER` matches a header that the deployment proxy overwrites; do not enable a spoofable header as the source of client identity.

## Threat table

| Threat | Control | Remaining limitation |
|---|---|---|
| Prompt injection in pasted text | Untrusted data delimiting, no model tools, adversarial tests | Language models can still be influenced; review remains necessary |
| Fabricated quote | Exact quote match, source offsets, source-polarity inference and ambiguous-repeat rejection | A valid quote can still be semantically misclassified; human review remains necessary |
| Overstated paraphrase | Model statement must equal the exact evidence phrase | Users may edit the statement after generation; review label remains |
| Provider data retention | Provider due diligence and user notice | Depends on the provider and its settings |
| Request flooding | Streamed byte limit, timeout, bounded process-local limiter | Multi-instance enforcement requires edge/shared rate limiting; trusted proxy must overwrite the configured IP header |
| Provider outage | Recoverable error; no false success | Service remains unavailable until provider recovers |
| Script injection | React text rendering; do not use raw HTML | Any future rich-text/Markdown output needs sanitisation |
| Lost user edits | UI warning that state is session-only | The MVP does not recover edits after refresh/close |

## Not a compliance certification

These are implementation controls and a deployment checklist. They do not establish legal compliance, security certification or guaranteed AI correctness.


## Groq-specific controls

- The API endpoint is fixed to `https://api.groq.com/openai/v1/chat/completions`; no client or environment-configurable base URL is accepted.
- The API key is `GROQ_API_KEY` and is never returned by the health endpoint.
- The default model is `openai/gpt-oss-20b`; model overrides are restricted to the adapter's strict Structured Outputs allow-list.
- Strict Structured Outputs are used, followed by independent Zod and source-evidence validation. Schema adherence does not guarantee semantic correctness.
- Groq 401/403, 429 with bounded Retry-After, 400 model/schema errors, upstream failures, refusals, truncated completions, malformed responses, oversized bodies, network errors, timeouts and caller cancellations have distinct internal error codes. Raw provider error bodies and source text are not logged.


## Secure Intake Shield (browser-local preflight)

Before submission, the browser scans the pasted request for selected patterns that may represent private-key blocks, AWS key identifiers, GitHub tokens, Slack tokens, Stripe secret keys, JWT-like strings, credential assignments, email addresses and phone numbers.

- The scan runs locally in the browser. The scanner does not send the matched values to a separate detection service.
- The UI masks matched values in its warning list.
- A user can redact all detected values locally. The redacted request replaces the textarea content and is the exact content subsequently submitted to Groq; evidence offsets therefore refer to the redacted source.
- Alternatively, the user must explicitly acknowledge the findings before submitting the original text.
- Detection is heuristic and has false positives and false negatives. It is not a data-loss-prevention system, secret manager, malware scanner or guarantee that all personal data/secrets are removed.
- Users should still inspect the request manually and avoid sending credentials or unnecessary personal data.


## Scope Drift Sentinel follow-up requests

A later client update submitted to Scope Drift Sentinel is treated as a new untrusted request. It uses the same browser-local Secure Intake Shield, same-origin and streamed body controls, API rate protection, Zod validation and server-side Groq adapter as the original request. The baseline snapshot is not sent to an additional service; only the user-submitted follow-up text is analysed by the existing API. The deterministic comparison runs in application code after the updated result is validated.

The comparison report is retained in browser session state only. It does not create a persistent audit trail, verify the identity of the client who authored the update, prove legal acceptance, send a message or approve a scope change. Both source snapshots and their evidence quotations should be reviewed before a human records any decision elsewhere.
