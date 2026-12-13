# Implementation Notes and Round 1 Traceability

| Round 1 plan commitment | Implementation location | Notes |
|---|---|---|
| One pasted request | `src/components/BriefReadyApp.tsx` | Single textarea; 12-character minimum and 10,000-character maximum |
| Original wording visible | Results source card | The original request is displayed read-only and can be copied |
| Requirement extraction | `src/lib/provider.ts`; `src/lib/core.mjs` | Groq Cloud adapter plus deterministic no-key demo analyser |
| Confirmed / Unclear / Missing | Domain result and review tab | Missing is modelled as an omitted field rather than an evidence-backed requirement |
| Exact evidence quotes | `validateModelPayload` in `core.mjs` | Exact substring match, server-computed offsets and ambiguous repeated-phrase rejection |
| Vague-word detection | `VAGUE_PATTERNS` and model prompt | Deterministic list plus model-assisted contextual interpretation |
| Draft brief | `buildResult` in `core.mjs`; Draft brief tab | Confirmed requirements only; unresolved fields default to To be confirmed |
| Deliverables checklist | `buildResult`; Checklist tab | Confirmed outputs are separate from clarification tasks |
| Prioritised client questions | `buildResult`; Questions tab | Deduplicated and sorted High / Medium / Low |
| Editing and copy | `BriefReadyApp.tsx` | Brief fields, checklist entries and questions are editable; original requirements and evidence are read-only; clipboard actions include fallback handling and combined export |
| No business integrations | API and UI scope | No CRM, email, messaging, payment, calendar or project-management API |
| Scope integrity / contradiction detection | `src/lib/scope-integrity.mjs`; Scope integrity tab | Deterministic selected-concept conflict detection, 13-dimension coverage and category-based impact mapping; heuristic, not certification |
| Sensitive-input preflight | `src/lib/intake-security.mjs`; Secure Intake Shield | Browser-local pattern scan, masked findings, explicit redaction or acknowledgement; not full DLP |
| Client answer tracking | `src/lib/decision-ledger.mjs`; Client Decision Ledger | Session-only answer notes, human-reviewed state, review reset after edits; no messaging or persistent audit log |
| Privacy and security | API route, provider adapter, HTTP guards, headers and docs | No database; server-only key; streamed byte limit; same-origin guard; allow-listed proxy identity; no request-body logging; bounded process-local limiter |

## Deliberate technical concretisations

- The AI provider is Groq Cloud, called through its Chat Completions endpoint using the OpenAI-compatible wire format. The default `openai/gpt-oss-20b` model supports Groq strict JSON Schema Structured Outputs. The endpoint is fixed server-side; arbitrary provider URLs are not configurable.
- The model must emit a statement equal to its evidence quote. This is more restrictive than free paraphrase but improves traceability and reduces the risk of presenting an unsupported paraphrase as confirmed.
- The browser stores edits in memory for the active page session, matching the no-database MVP.
- A local rules analyser allows core demo use without an API key. It is labelled as a fallback and is not represented as equivalent to contextual AI analysis.
- Requirement polarity is inferred from nearby source context. Negative requirements are retained as exclusions; conditional requirements are kept out of confirmed deliverables and become clarification tasks.
- Repeated evidence phrases with conflicting positive/negative/conditional contexts are rejected unless the model quotes enough text to disambiguate.
- Browser analysis is cancellable, stale responses are ignored, and edits to the source request produce a visible stale-analysis warning.
- The rate limiter is bounded but process-local. Multi-instance production hosting needs edge-level/shared rate limiting, and the configured client-IP header must be overwritten by the trusted hosting proxy.


## Groq provider integration

- Provider: Groq Cloud Chat Completions REST API (`https://api.groq.com/openai/v1/chat/completions`).
- Secret: `GROQ_API_KEY`, server-side only.
- Default model: `openai/gpt-oss-20b`.
- Output format: strict JSON Schema (`response_format.type = json_schema`, `strict = true`).
- Completion limit: `max_completion_tokens` (Groq's current API field; the deprecated `max_tokens` field is not used).
- Supported strict-output model IDs are allow-listed in `src/lib/groq-client.mjs`.
- The Groq adapter is separated from the BriefReady domain logic and can be tested with an injected fetch implementation.
- Authentication, account quota, Retry-After, model compatibility, refusal, truncated output, malformed response, output-size limit, timeout and cancellation paths are covered by adapter tests.
- No SDK dependency is required; the adapter uses the native server-side Fetch API and never ships credentials to the browser.


## Product differentiation in the current build

The current implementation extends the core brief-review workflow with six connected capabilities: ScopeGuard (contradiction, coverage and decision-impact review), Secure Intake Shield (browser-local sensitive-pattern review and explicit user-controlled redaction), Client Decision Ledger (session-only client replies with explicit human review), Build Readiness Radar (ten-dimension technical decision review), Scope Drift Sentinel (evidence-backed comparison of two validated request snapshots), and Acceptance Verification Matrix (editable, source-backed verification drafts with separate exclusion checks and enforced human review). These features represent Code Armour's AI/ML, cybersecurity, backend and systems-engineering strengths while preserving the MVP exclusions: no accounts, database, client messaging, CRM or automatic scope approval. See `docs/FEATURE_DIFFERENTIATION.md` for design boundaries and limitations.


## Scope Drift Sentinel — v1.4.0

The Scope Drift Sentinel compares the baseline analysis with a later client update. The follow-up is analysed by the same `/api/analyze` route, Secure Intake Shield and Groq provider adapter. A deterministic post-validation comparator then produces source-backed categories: restated, potential changes, explicit direction conflicts, added and not restated. It validates exact quotations and offsets against each snapshot independently and uses one-to-one token/category matching.

A baseline item absent from the update is explicitly labelled `not restated`, never removed or withdrawn. The displayed overlap percentage is a matching heuristic, not semantic proof or a confidence score. The baseline brief is immutable; the tool does not approve or apply changes. A stale original request disables comparison until the original is reanalysed. The comparison report remains in browser session state.


## Acceptance Verification Matrix — v1.5.1

The matrix is generated after analysis by `src/lib/verification-matrix.mjs`. It accepts only Confirmed requirements with positive or negative polarity and exact source-span evidence. It generates a proposed verification method and expected observation; it does not invent test data, measurable thresholds or test results. Positive requirements and explicit exclusions receive different verification types. The browser panel permits bounded edits to the verification method, expected observation, acceptance basis, test-data notes and team notes. Editing a reviewed case returns it to draft. The matrix is session-only and is not a test runner or client-approval mechanism.
