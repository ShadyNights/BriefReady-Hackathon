# BriefReady Test Plan and Results

## Automated source-only suite

**Source package version:** 1.5.1.

Direct dependency versions are pinned in `package.json`. A committed `package-lock.json` is still required for transitive dependency reproducibility and must be generated after installing from a network-enabled environment.

Run:

```bash
npm test
```

The Node.js built-in suite currently contains **164 tests**: 49 core/domain tests, 22 Build Readiness Radar tests, 12 HTTP-guard/rate-limit tests, 18 Groq adapter contract/failure-path tests, 9 Secure Intake Shield tests, 9 ScopeGuard tests, 11 Client Decision Ledger tests, 15 Scope Drift Sentinel tests and 19 Acceptance Verification Matrix tests.

### Domain and requirement-analysis coverage (49 tests)

The suite exercises:

- Confirmed, Unclear and Missing classification for the clothing-business example.
- Exact source quotation and server-derived offset validation.
- Separation of confirmed deliverables from clarification tasks.
- Preservation of the original request.
- Brief fields marked `To be confirmed` when unsupported.
- High/Medium/Low clarification-question prioritisation and deduplication.
- Relative and incomplete dates, weekdays, ISO dates and ambiguous numeric dates.
- Page count, admin capability, payment, audience, integrations, deployment, operations and acceptance omissions.
- Explicit positive, negative and conditional requirement polarity.
- Technology and data-retention exclusions.
- Currency values, including Indian grouping separators and decimals.
- Detection of unrelated commerce assumptions in healthcare and non-digital requests.
- Model payload schema assumptions, fabricated or paraphrased quote rejection, repeated evidence in conflicting contexts and model attempts to overrule source polarity.
- Conditional model output being downgraded to Unclear and excluded from confirmed scope.
- Negative phrasings including “does not require an admin panel” suppressing contradictory Missing decisions.
- Generic app requests and role-based actor/capability extraction.
- Page quantity versus page-list distinction and enumerated page names.
- Commerce feature extraction, multiple explicit dates, invalid dates and month-only dates.
- AI Missing decisions contradicted by source facts and quantity-aware page-list corrections.

### Build Readiness Radar (22 tests)

The suite verifies that the ten technical dimensions are applicable only to digital/AI work, explicit stack and control details are recognised, generic wording remains a clarification, measurable targets differ from vague claims, exact evidence spans remain valid, and the summary reconciles to the number of dimensions. It also verifies that the radar does not claim certification or invent quotations for absent information.

### HTTP guards and rate limiting (12 tests)

The suite exercises:

- Valid JSON with and without `Content-Length`.
- Streamed body limits, declared body limits and oversize rejection.
- Invalid JSON and malformed UTF-8 rejection.
- Matching Origin and same-origin Fetch Metadata acceptance.
- Cross-origin, cross-site and unclassified originless request rejection.
- Rejection of arbitrary forwarded headers.
- Allow-listed trusted-proxy client identity.
- Fixed-window rate limiting, retry delay and client-window isolation.

## TypeScript/TSX syntax parsing

A source parser pass was performed over all 31 TypeScript, TSX and MTS declaration files in `src` and `e2e` using the globally available TypeScript parser. It reported zero syntax diagnostics. This checks syntax only; it is **not** a substitute for `tsc --noEmit` type checking or Next.js compilation.

### Groq provider adapter coverage (18 tests)

The Groq adapter tests exercise configuration and the REST contract using an injected `fetch` implementation. They cover the production default model, strict-JSON model allow-list, fixed endpoint, `max_completion_tokens`, strict JSON Schema, bearer-key placement, authentication failures, HTTP 429 with bounded `Retry-After`, HTTP 400 model/schema errors, refusal, truncation, empty content, malformed JSON, response-size limit, caller cancellation and sanitised network errors. These are mocked contract tests, not proof of live Groq account access.

## Browser tests

Run:

```bash
npx playwright install chromium
npm run test:e2e
```

The Playwright suite specifies 32 scenarios and covers:

- Completing the core flow in rule-based demo mode.
- Empty/short-input validation and editing the generated brief.
- Exclusion handling and display, including page quantity versus missing page list.
- Arrow-key review-tab navigation and stale-result handling.
- Locating exact evidence in the original request.
- Preserving actor-based capabilities as separate requirements.
- Editing and completing checklist deliverables.
- Marking a Missing decision not applicable and restoring it.
- Editing client questions and changing their priority.
- Copying the full result bundle.
- Checking mobile layout for horizontal overflow.
- Displaying a useful not-found recovery page.

### Acceptance Verification Matrix (19 tests)

The matrix tests cover source-exact evidence and offsets, positive versus exclusion verification, exclusion of Unclear and conditional requirements, unsupported categories, security/privacy priority cues, no invention of pass criteria or test data, bounded edits, immutable evidence/IDs, expected-observation editing, review-state reset and output disclaimer integrity.

The Playwright specification adds three scenarios: editing and reviewing an acceptance-verification draft, verifying a negative requirement as an exclusion, and copying the standalone verification matrix. These browser scenarios are specified but have not been executed in this environment.

### Scope Drift Sentinel (15 tests)

The comparison suite verifies exact evidence against each of two source snapshots, identical restatements, explicit positive/negative reversals, condition changes, newly appearing requirements, one-to-one matching for repeated phrases, nested duplicate evidence filtering, invalid quote rejection, offset integrity, summary reconciliation and the non-removal rule for omitted items.

The Playwright specification adds three scenarios: a complete follow-up comparison with explicit reversal/not-restated behaviour, enforcement of Secure Intake acknowledgement before an updated request reaches the analysis API, and blocking comparisons against a stale baseline.

## Full verification

Run:

```bash
npm run verify
npm run test:e2e
```

`npm run verify` executes the source tests, TypeScript type checking, ESLint and the Next.js production build.

## Latest execution status for this packaged source

- Node source-only suite: **164 passed, 0 failed** (49 core, 22 readiness, 12 HTTP, 18 Groq, 9 intake, 9 ScopeGuard, 11 Decision Ledger, 15 Scope Drift, 19 Verification Matrix).
- TypeScript/TSX/MTS parser pass: **31 files parsed, 0 syntax diagnostics**.
- Local source-import scan: **0 unresolved local imports**.
- PostCSS: `globals.css` parsed; **334 pixel-based font-size declarations**, none below 12 px.
- JavaScript modules: `node --check` passed.
- ZIP integrity: verified after packaging.
- Full `tsc --noEmit`, ESLint, Next.js production build and Playwright browser execution: **not verified in this environment**, because dependency installation could not reach `registry.npmjs.org` (`EAI_AGAIN`).
- Live Groq integration, public deployment and incognito judging journey: **not verified**; these require an actual provider credential and deployment account.

Do not represent unexecuted checks as passing. Run the full verification commands in a network-enabled environment before calling the application production-released.

## Manual pre-submission checks

- [ ] Confirm the UI labels rule-based demo mode when no AI key is configured.
- [ ] Test the clothing-business sample and inspect all three statuses.
- [ ] Test negative requirements such as “no login” and “does not require online payments”.
- [ ] Test a conditional request such as “if time permits, include analytics”.
- [ ] Test a healthcare request with a patient-data retention constraint.
- [ ] Test a technology exclusion and a positive technology choice.
- [ ] Test currency values such as `₹1,00,000` and full-year dates.
- [ ] Test a prompt-injection phrase as untrusted source text.
- [ ] Edit the brief, checklist and client questions.
- [ ] Mark a Missing field not applicable and restore it.
- [ ] Copy the original request, review, brief, checklist, questions and complete result.
- [ ] Test short and over-limit inputs.
- [ ] Test provider timeout, authentication failure, quota failure and malformed output in Groq AI mode.
- [ ] Verify keyboard-only navigation, reduced motion, mobile layout and focus visibility.
- [ ] Open the final deployment and repository in a private browser window without signing in.


### Client Decision Ledger

- A response note starts in `received` state and is never auto-approved.
- A non-empty answer can be explicitly marked `reviewed` by the user.
- Editing a reviewed answer resets it to `received`; clearing it resets it to `awaiting`.
- The UI and copy output state that these notes are session-only and do not automatically change the confirmed brief.
- Unit tests verify the state transitions, summary counts and preservation when a question is temporarily marked not applicable. Browser tests verify response capture, explicit human review, edited-answer reset and copy output.


The Playwright specification contains **32 browser scenarios** spanning the primary workflow, editable artefacts, source evidence navigation, ScopeGuard, Secure Intake Shield, the Client Decision Ledger, Build Readiness Radar, Scope Drift Sentinel, the Acceptance Verification Matrix, keyboard navigation, responsive layout and error recovery. The specification is present in `e2e/briefready.spec.ts`; do not treat those scenarios as executed until `npm run test:e2e` completes successfully with the browser installed.


## Build Readiness Radar v1.2.0 verification update (historical baseline)

The v1.2.0 source-only suite contained **125 passing tests**: 48 domain/core, 18 readiness radar, 12 HTTP guards, 18 Groq adapter, 9 intake-security, 9 ScopeGuard and 11 Decision Ledger tests. A TypeScript AST parse pass at that stage covered the then-current source files. These historical checks do not replace type-checking or browser rendering.

The v1.2.0 E2E specification contained 23 scenarios, including three Build Readiness Radar cases. They were specified rather than executed in that environment.


## v1.3.0 readiness-classifier precision checks

At v1.3.0, three additional regression tests guarded against readiness false positives: ordinary prose containing the word “use” does not establish a named implementation stack; explicitly named technologies do; and generic “must pass” wording does not establish a defined testing strategy. The Readiness Radar suite contained 22 tests and the complete Node suite contained 129 tests at that historical release. The v1.5.1 suite contains 164 tests, including two additional state-integrity regressions for review-reset enforcement and unique verification-case identifiers.
