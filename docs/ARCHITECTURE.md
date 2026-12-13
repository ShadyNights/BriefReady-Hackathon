# BriefReady Architecture

## 1. Architectural objective

Deliver one complete request-review workflow with the smallest viable runtime surface. The MVP is stateless from the server's perspective: one request enters the analysis route, a validated structured result returns to the browser, and all editing takes place in active client state.

## 2. Logical architecture

```mermaid
flowchart TD
    A[Browser: original request] --> A0[Secure Intake Shield: local pattern scan and explicit redaction/acknowledgement]
    A0 --> B[POST /api/analyze]
    B --> C[Same-origin + streamed byte-limit checks]
    C --> D[Zod input validation + trusted-proxy throttle]
    D --> E{AI key configured?}
    E -- Yes --> F[Groq Cloud provider adapter]
    E -- No --> G[Deterministic demo analyser]
    F --> H[Zod response validation]
    H --> I[Exact quote + offset + polarity validation]
    G --> J[Structured domain result]
    I --> J
    J --> K[Derive brief, checklist, client questions]
    K --> K0[ScopeGuard: conflicts, 13-dimension coverage, decision-impact map]
    K0 --> K1[Build Readiness Radar: ten deterministic technical dimensions]
    K1 --> K2[Acceptance Verification Matrix: eligible confirmed requirements only]
    K2 --> L[Browser review and editing state]
    L --> M[Copy-to-clipboard controls]
    L --> N[Scope Drift Sentinel: submit follow-up as a second validated analysis]
    N --> O[Deterministic source-span and polarity comparison]
    O --> P[Human review; baseline remains immutable]
```

## 3. Trust boundaries

- Browser input is untrusted.
- The project request is passed to the model as untrusted data and is not allowed to override the system instructions.
- The model is not granted tools, email, browser, filesystem, database or external-action permissions.
- Model-generated output is not trusted solely because it is JSON. Zod checks structure; domain validation checks exact evidence strings.
- Source offsets are calculated by the server from the submitted source, not accepted from the model.
- The browser receives a validated result and keeps user edits in memory only.
- Secure Intake Shield runs in the browser before the user submits the request. It uses heuristic patterns, masks matched values in its warning UI and performs redaction locally only after an explicit user action. A user may alternatively acknowledge and proceed with the original text.
- ScopeGuard runs as deterministic domain logic after requirements and missing decisions are validated. It does not ask the model to generate a readiness score or invent severity. Its coverage states are review labels, and its impact areas are category-based planning cues.

## 4. Data contract

### Request

```json
{ "request": "The exact original client request" }
```

Limits: trimmed text must be at least 12 characters and at most 10,000 characters.

### Requirement

```json
{
  "id": "req-1",
  "status": "Confirmed | Unclear",
  "category": "Deliverable",
  "statement": "exact source substring",
  "evidence": "exact source substring",
  "start": 10,
  "end": 25,
  "rationale": "Why the item has this status",
  "isDeliverable": true
}
```

The model's `statement` must exactly equal `evidence`. This deliberately conservative rule prevents a free-form paraphrase from being presented as though the paraphrased words appeared in the request. The server computes `start` and `end` offsets and infers positive, negative or conditional polarity from the source context. If the same evidence phrase occurs in source contexts with conflicting polarity, the model response is rejected and must provide a longer disambiguating quotation.

### Scope integrity (derived)

The result also includes a deterministic `integrity` object with `conflicts`, `coverage`, `impacts` and a `summary`. Conflict evidence references validated requirement IDs and exact source spans. Coverage dimensions reference matching requirements and missing-decision IDs. Impact items are linked to one unresolved requirement or decision. The values are not model-generated confidence scores, cost estimates, schedule estimates or certification of completeness. See `docs/SCOPEGUARD_ENGINE.md`.

### Missing decision

A Missing item is a gap, not a requirement. It has a field name, category, explanation, priority and question. It has no evidence quote and is not included in confirmed deliverables.

## 5. Deterministic output derivation

- The project objective is taken from a Confirmed item categorised as `Project objective`; otherwise the brief uses a confirmed deliverable description as a provisional summary or states `To be confirmed`.
- The confirmed scope includes only explicitly positive Confirmed items; negative requirements are retained as exclusions, and conditional items remain clarification work until their condition is resolved.
- Design, timeline, constraint, responsibility and acceptance fields include Confirmed values only. Otherwise they use `To be confirmed`.
- Unclear and Missing items go into unresolved decisions and clarification tasks.
- Confirmed deliverables and clarification tasks are separate lists.
- Questions are produced from Unclear and Missing decisions, plus detected conflict-resolution prompts; they are deduplicated and sorted by High, Medium and Low priority.
- ScopeGuard derives direct opposite-polarity conflicts, a 13-dimension coverage view and category-based impact areas after evidence validation.

## 6. Provider failure behaviour

When `GROQ_API_KEY` is configured, a Groq timeout, quota error, invalid JSON, schema error or evidence mismatch is a failed analysis. The system shows a recoverable error and does not silently switch to deterministic demo mode. The deterministic analyser is used only when `GROQ_API_KEY` is not configured.

## 7. Persistence

There is no database or account model. Original request, generated result and edits are held in the active browser session. The UI warns users that a refresh or tab close can discard edits.

## 8. Operational limitations

The in-memory rate limiter is bounded and process-local. It is an emergency application guard, not a substitute for edge-level or shared rate limiting in a horizontally scaled deployment. The route enforces a streamed 48 KiB JSON body limit even when `Content-Length` is absent, checks same-origin/fetch metadata, and uses only a configured allow-listed proxy IP header. The hosting proxy must overwrite that header; the app does not trust arbitrary `X-Forwarded-For` values. The provider adapter targets Groq Cloud Chat Completions at a fixed server-side HTTPS endpoint and uses strict JSON Schema Structured Outputs. The default model is `openai/gpt-oss-20b`; only Groq model IDs listed in the adapter allow-list are accepted. The API key is read only from `GROQ_API_KEY` on the server.


## Client Decision Ledger

The Client Decision Ledger is a browser-session feature layered over generated clarification questions. Each question may hold a client-response note and a response-review state. The state transitions are implemented as pure functions in `src/lib/decision-ledger.mjs`, and the UI is isolated in `src/features/questions/DecisionLedger.tsx`. A response must be explicitly reviewed by the user; edited responses return to the received/unreviewed state. Marking a linked Missing decision as not applicable hides its question but preserves the question identity and session response so restoration does not erase work. These notes do not modify the source request, extracted requirements or confirmed project brief. No database, account or client messaging integration is introduced.


## Build Readiness Radar

`src/lib/readiness-radar.mjs` provides deterministic technical-readiness signals derived directly from the submitted source text. It does not call the model and does not invent architecture decisions. Each of ten dimensions is classified as `Addressed in request`, `Needs clarification`, `Not mentioned` or `Not applicable`. Any displayed evidence includes an exact quote and source character offsets computed from the original string.

The UI feature is `src/features/readiness/BuildReadinessPanel.tsx`. It provides a filterable view of all dimensions, evidence navigation into the original request, and copyable clarification questions. Readiness data is derived inside `buildResult`, so both Groq and rule-based analysis use the same deterministic engine. The feature must not be interpreted as architecture approval, security certification, feasibility verification, cost estimation or legal advice.


## 9. Scope Drift Sentinel — two-snapshot comparison

`src/features/delta/ScopeDeltaPanel.tsx` allows a user to paste a later client update after the baseline analysis has completed. The follow-up goes through the same local Secure Intake Shield preflight, `POST /api/analyze` request validation, Groq provider adapter (when configured), Zod/model validation and deterministic evidence checks as the original request. There is no second provider path and no client-side API key.

`src/lib/scope-delta.mjs` compares only the two returned, source-backed requirement snapshots. It verifies that each evidence quote matches the character offsets in its own original request, filters nested duplicate spans, then performs deterministic one-to-one text/category matching. It reports `retained`, `changed`, `conflict`, `added` and `not-restated`. Positive/negative polarity reversal is surfaced as a conflict; conditional polarity changes are review items.

Important limitations and trust boundaries:

- Similarity is a deterministic text-overlap heuristic, not semantic proof, a probability or an AI confidence score. A person must review every match.
- `not-restated` means only that no sufficiently similar statement was found in the follow-up. It never means removed, withdrawn or rejected.
- `added` means a requirement appears only in the follow-up snapshot. It is not approved scope.
- Both exact quotes and offsets are shown; the model does not generate the comparison or source evidence.
- The baseline request, its result and the confirmed brief are read-only. No comparison action changes them automatically.
- Both snapshots and the report remain in browser session state. There is no project history, account, database or client-message integration.
- A report is only as complete as each input analysis. If either analysis used the deterministic demo analyser, the UI labels that mode.

The test module is `tests/scope-delta.test.mjs`; the Playwright scenarios are in `e2e/briefready.spec.ts`.


## 10. Acceptance Verification Matrix

`src/lib/verification-matrix.mjs` derives the matrix after the requirement result has passed schema, evidence, offset and polarity validation. It accepts only Confirmed requirements with exact evidence and supported categories. Negative polarity becomes an exclusion verification; Unclear, Missing and conditional items remain outside verification scope. The matrix is derived inside `buildResult`, so Groq and deterministic demo analyses share the same rules.

The UI is `src/features/verification/VerificationMatrixPanel.tsx`. It presents the source requirement, suggested verification method, expected observation, acceptance basis, test-data/environment notes and team notes. These working fields are editable, bounded and session-only. Editing any field resets a reviewed case to `draft`. Source evidence, IDs and polarity cannot be edited through the domain update function.

The matrix must not invent measured pass/fail thresholds, test data, execution results, client-approved acceptance criteria or certifications. It is a preparation artefact, not a test execution system. The pure-domain suite is `tests/verification-matrix.test.mjs`; browser scenarios are specified in `e2e/briefready.spec.ts`.
