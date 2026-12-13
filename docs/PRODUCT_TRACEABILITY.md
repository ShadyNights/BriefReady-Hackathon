# BriefReady Product Traceability Matrix

**Team:** Code Armour  
**Product:** BriefReady  
**Source baseline:** Round 1 Project Plan, Appendix C — MVP Acceptance Checklist  
**Current source package:** 1.5.1

This matrix maps the original Round 1 acceptance conditions to the current source implementation and tests. It distinguishes implemented source behaviour from environment-dependent release verification.

| Plan ID | Original acceptance condition | Implementation location | Verification | Status |
|---|---|---|---|---|
| AC-01 | User enters one project request and submits it | `src/components/BriefReadyApp.tsx`; `src/app/api/analyze/route.ts` | Playwright core workflow; request validation tests | Implemented; browser execution pending |
| AC-02 | Original request remains visible and unchanged | `buildResult` in `src/lib/core.mjs`; read-only `.source-text` view | Source preservation tests; Playwright evidence view | Implemented |
| AC-03 | Requirements are discrete where practical | `analyseWithRules`, `validateModelPayload` in `src/lib/core.mjs` | Requirement extraction regressions | Implemented with documented heuristic/model limits |
| AC-04 | Each item receives Confirmed, Unclear or Missing | Domain status types and result builders | Core tests | Implemented |
| AC-05 | Every Confirmed item has exact quote and offsets | `validateModelPayload`, `addRequirement`, `isEvidenceValid` | Exact quote, offset, repeated-span and negation tests | Implemented |
| AC-06 | Every Unclear item has exact quote and explanation | `VAGUE_PATTERNS`, `validateModelPayload`, requirement UI | Vague terms, relative date and model evidence tests | Implemented |
| AC-07 | Missing items contain no fabricated quote and are not agreed work | `MISSING_TEMPLATES`, `buildResult` | Missing-vs-deliverable tests | Implemented |
| AC-08 | Vague terms and relative dates are flagged | `VAGUE_PATTERNS` and date extraction rules | Relative, weekday, ISO and ambiguous date tests | Implemented with deterministic language coverage limits |
| AC-09 | Brief uses Confirmed details only; unresolved fields say To be confirmed | `buildResult` in `src/lib/core.mjs`; brief editor | Confirmed-only scope tests and Playwright editor test | Implemented |
| AC-10 | Confirmed deliverables are separate from clarification tasks | `buildResult` checklist builder | Checklist separation tests | Implemented |
| AC-11 | Questions are prioritised, editable and linked to open items | `buildResult`, `QuestionEditorCard.tsx`, `DecisionLedger.tsx` | Priority, deduplication and Decision Ledger tests | Implemented |
| AC-12 | User can edit brief, checklist and questions | `BriefReadyApp.tsx`, `TextListEditor.tsx`, `ChecklistItemRow.tsx`, `QuestionEditorCard.tsx` | Playwright editing scenarios specified | Implemented; browser execution pending |
| AC-13 | User can copy each output and the full result | `CopyControl.tsx`; export serializers in `BriefReadyApp.tsx` | Copy-control browser scenarios specified | Implemented; browser execution pending |
| AC-14 | Invalid, oversized, malformed and provider-failure cases are recoverable | `http-guards.mjs`, `route.ts`, `groq-client.mjs`, route UI error states | HTTP and Groq failure-path tests | Implemented at source level |
| AC-15 | Request body is not written to routine application logs | `route.ts` logs request ID and error code only | Source review | Implemented; production log configuration must preserve this rule |
| AC-16 | Provider credentials remain server-side | `provider.ts`, `groq-client.mjs`, server API route | Groq adapter tests and source review | Implemented; live secret handling requires deployment verification |
| AC-17 | Keyboard operation, visible focus and responsive layouts | Tab keyboard handler and `globals.css`; semantic controls | E2E scenarios specified | Implemented; assistive-technology/browser audit pending |
| AC-18 | AI output is a draft requiring human review | UI notices, brief disclaimer and Client Decision Ledger | Source review and Decision Ledger tests | Implemented |

## Additional Code Armour capabilities

These capabilities extend the original acceptance checklist; they do not replace or weaken AC-01 through AC-18.

| Capability | Purpose | Main implementation | Safeguard |
|---|---|---|---|
| ScopeGuard | Detect inclusion/exclusion conflicts, map requirement coverage and show affected workstreams | `src/lib/scope-integrity.mjs`; `ScopeIntegrityPanel.tsx` | Does not choose which conflicting instruction wins; no cost/time estimates |
| Secure Intake Shield | Detect selected credential and personal-data patterns before submission | `src/lib/intake-security.mjs`; `SecureIntakePanel.tsx` | Local heuristic only; user can redact or explicitly acknowledge unchanged submission; not a DLP guarantee |
| Client Decision Ledger | Record client answers against questions and track human review | `src/lib/decision-ledger.mjs`; `DecisionLedger.tsx` | Session-only; no client identity verification, messaging or automatic scope approval |
| Build Readiness Radar | Surface stated, unclear and absent engineering decisions across ten technical dimensions | `src/lib/readiness-radar.mjs`; `BuildReadinessPanel.tsx` | Deterministic, exact-source evidence; not architecture, security, legal or feasibility certification |
| Scope Drift Sentinel | Compare two validated request analyses and preserve evidence for restatements, potential changes, conflicts, additions and not-restated items | `src/lib/scope-delta.mjs`; `ScopeDeltaPanel.tsx` | 15 deterministic comparison tests; 3 Playwright scenarios specified | Heuristic comparison only; not semantic proof, approval or removal detection |

## Additional scope-change acceptance conditions — v1.4.0

These conditions extend the Round 1 brief-review workflow. They do not replace or alter AC-01 through AC-18.

| Extension ID | Acceptance condition | Implementation location | Verification | Status |
|---|---|---|---|---|
| EXT-01 | A user can submit a later client update after the baseline analysis | `ScopeDeltaPanel.tsx` reuses `POST /api/analyze` | Scope Drift Playwright flow | Implemented; browser execution pending |
| EXT-02 | Follow-up text passes the same Secure Intake preflight and server validation as the original | `ScopeDeltaPanel.tsx`; existing intake and API route | Sensitive update acknowledgement E2E; source tests | Implemented at source level |
| EXT-03 | Comparison evidence quotes and offsets are valid against the correct source snapshot | `scope-delta.mjs` | Exact source-span tests for both snapshots | Implemented |
| EXT-04 | Comparison classifies restated, changed, explicit polarity conflicts, additions and not-restated items | `scope-delta.mjs`; `ScopeDeltaPanel.tsx` | `tests/scope-delta.test.mjs` | Implemented |
| EXT-05 | Omitted baseline items are never labelled removed or withdrawn | `scope-delta.mjs`; comparison UI and serializer | Not-restated regression tests | Implemented |
| EXT-06 | Comparison never mutates the baseline brief or approves a scope change | Read-only baseline and client-side comparison state | Source review and unit tests | Implemented |
| EXT-07 | User can copy the comparison report independently and with all results | `CopyControl.tsx`; `BriefReadyApp.tsx` | E2E copy scenarios specified | Implemented; browser execution pending |
| EXT-08 | Comparison is blocked when the original request differs from the validated baseline | `BriefReadyApp.tsx`; `ScopeDeltaPanel.tsx` | Stale-baseline Playwright scenario specified | Implemented; browser execution pending |

## Original MVP boundary retained

- One pasted request per active analysis session.
- Original source remains read-only and is the evidence of record.
- Confirmed and Unclear items require exact source quotations.
- Missing information is an omission, not a deliverable.
- Confirmed-only brief generation; unresolved content is marked `To be confirmed`.
- Confirmed deliverables are separate from clarification tasks.
- User edits and copies outputs; human judgement remains central.
- Groq is the hosted AI inference provider; credentials remain server-side.
- No login, persistent project database, CRM, external messaging, payment processing or project-management integrations.

## Release verification still required

The matrix above describes implementation locations and source-level test coverage. It is not a claim of a completed production deployment. Before public submission, run `npm ci`, `npm run verify`, `npm run test:e2e`, live Groq inference, and anonymous/incognito deployment tests. Confirm that no source request, credential or private evidence is written to production logs.


## Acceptance Verification Matrix acceptance conditions — v1.5.1

| Extension ID | Acceptance condition | Implementation location | Verification | Status |
|---|---|---|---|---|
| EXT-09 | Every eligible source-validated Confirmed positive/negative requirement may produce a verification draft | `src/lib/verification-matrix.mjs`; `buildResult` | Verification Matrix tests | Implemented |
| EXT-10 | Each verification draft retains an exact evidence quote and source offsets | `verification-matrix.mjs` | Evidence span and paraphrase rejection tests | Implemented |
| EXT-11 | Negative requirements create exclusion checks, not positive deliverables | `verification-matrix.mjs`; `VerificationMatrixPanel.tsx` | Exclusion verification tests | Implemented |
| EXT-12 | Unclear and conditional requirements are not promoted into verification scope | `verification-matrix.mjs` | Conditional/unclear exclusion tests | Implemented |
| EXT-13 | Team can edit verification method, expected observation, acceptance basis, test data notes and notes | `VerificationMatrixPanel.tsx`; `updateVerificationCase` | Editable field tests; expected-observation regression | Implemented |
| EXT-14 | Editing a reviewed verification draft returns it to draft | `updateVerificationCase` | Review-state regression | Implemented |
| EXT-15 | Verification export includes evidence and the non-approval disclaimer | `serializeVerificationMatrix`; `BriefReadyApp.tsx` | Serializer and copy browser scenario specified | Implemented; browser execution pending |
| EXT-16 | The matrix does not invent measured acceptance thresholds, test data or execution results | `verification-matrix.mjs`; UI disclaimer | No-invention tests and source review | Implemented |
| EXT-17 | Editing verification content always resets review state, even if a caller combines the content edit with a request to mark it reviewed | `updateVerificationCase` in `verification-matrix.mjs` | Review-state bypass regression | Implemented |
| EXT-18 | Duplicate source requirement IDs cannot create colliding verification case IDs | `stableId` in `verification-matrix.mjs` | Duplicate-ID regression | Implemented |

The matrix is a proposed verification plan only. It is not a test runner, test execution report, client acceptance record or quality certification.
