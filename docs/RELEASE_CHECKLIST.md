# BriefReady Release Checklist

This checklist separates source-level verification from environment-dependent release verification. A checked source item is not a substitute for a successful deployment test.

## Functional requirements

- [ ] One request can be submitted and the exact original wording remains visible.
- [ ] Confirmed and Unclear requirements include exact quotations and server-derived offsets.
- [ ] Missing decisions are represented as omissions without fabricated evidence.
- [ ] Positive, negative and conditional requirement polarity is represented correctly.
- [ ] Conditional and negative items never enter confirmed deliverables.
- [ ] Dates, currency values, quantities, page lists and actor capabilities are retained accurately in the agreed regression examples.
- [ ] AI-generated Missing decisions already answered by the source are filtered or corrected.
- [ ] The brief remains editable and unresolved fields remain marked To be confirmed.
- [ ] Confirmed deliverables and clarification tasks remain separate and editable.
- [ ] Client questions can be edited and reprioritised.
- [ ] Client Decision Ledger records answers, requires explicit human review and resets review when a response changes.
- [ ] Temporarily marking a Missing decision not applicable preserves the associated response note for restoration.
- [ ] ScopeGuard exposes direct conflicts, requirement coverage and heuristic decision impacts without claiming full verification.
- [ ] Scope Drift Sentinel compares two validated source snapshots and preserves evidence from each.
- [ ] Scope Drift Sentinel labels omissions `not restated`, never `removed`; follow-up-only items are not automatically approved.
- [ ] Scope Drift Sentinel sends follow-up text through Secure Intake and the same `/api/analyze` path.
- [ ] Scope Drift comparison does not mutate the baseline brief or confirmed scope.
- [ ] Scope Drift comparison is blocked when the original request has changed since baseline analysis.
- [ ] Acceptance Verification Matrix includes only source-validated Confirmed positive/negative requirements.
- [ ] Explicit exclusions become exclusion checks and never positive deliverables.
- [ ] Unclear and conditional requirements remain outside the verification matrix.
- [ ] Verification cases retain exact source quotations and offsets.
- [ ] Method, expected observation, acceptance basis, test-data notes and team notes are editable; edits reopen review.
- [ ] Verification export preserves evidence and explicitly states that it is not a test execution report or client approval.
- [ ] Secure Intake Shield scans locally, masks findings, supports explicit redaction and requires acknowledgement before sending flagged content unchanged.
- [ ] Individual and complete result copy actions include current client-response notes.

## Source-level checks

- [x] 164 Node.js automated tests pass in the current container.
- [x] Scope Drift Sentinel validates comparison records and exact evidence spans before matching.
- [x] Scope Drift Sentinel invalidates prior comparison state when the baseline request changes.
- [x] 15 deterministic Scope Drift Sentinel regression tests pass.
- [x] 19 Acceptance Verification Matrix regression tests pass, including immutable evidence, negative exclusion checks, bounded edits and review-state reset.
- [x] 31 TypeScript/TSX/MTS files parsed with zero syntax diagnostics and zero unresolved local imports; this is not full type checking.
- [x] 32 Playwright browser scenarios are specified; they have not been executed in this container.
- [x] Source archive excludes `.env.local`, API credentials, `node_modules` and framework build output.
- [ ] Generate and verify a committed `package-lock.json` in a network-enabled environment. Direct dependency versions are pinned in `package.json`, but transitive dependency resolution is not locked yet.
- [ ] Full TypeScript type checking after dependency installation.
- [ ] ESLint after dependency installation.
- [ ] Next.js production build after dependency installation.
- [ ] Playwright browser tests after dependency and Chromium installation.

## Security and operations

- [ ] Configure `GROQ_API_KEY` only as a server-side environment variable.
- [x] Groq provider integration uses a fixed HTTPS endpoint, strict JSON Schema output and an allow-listed model ID.
- [x] 18 mocked Groq adapter contract/failure-path tests pass.
- [ ] Review Groq's retention, training and data-processing terms.
- [ ] Configure an allow-listed client IP header only when the hosting proxy overwrites it.
- [ ] Add shared/edge rate limiting for multi-instance deployment.
- [ ] Verify Groq model access, rate limits, timeout, cancellation, quota and malformed-response handling.
- [ ] Verify that application logs contain no source request, evidence quotation or credential.
- [ ] Review privacy notice and applicable legal obligations before accepting confidential or personal data.

## Browser and accessibility checks

- [ ] Complete the full workflow in current Chrome/Chromium.
- [ ] Complete the full workflow in at least one additional supported browser.
- [ ] Test a narrow mobile viewport and confirm no horizontal overflow.
- [ ] Test keyboard-only navigation, focus visibility and skip navigation.
- [ ] Test reduced-motion preferences.
- [ ] Review contrast, labels and screen-reader announcements against WCAG 2.2 AA criteria.
- [ ] Verify the public deployment and repository open without sign-in.

## Final release decision

Do not label the application production-released until the unchecked environment-dependent gates have been run successfully and the results recorded. The current source-only tests passing does not mean the live provider, public deployment or all browser interactions have been verified.

- [x] Build Readiness Radar covers ten technical dimensions with deterministic, source-grounded signals.
- [x] 22 Build Readiness Radar tests cover applicability, source evidence, vague versus concrete signals and false-positive controls.
- [x] Build Readiness Radar labels absent areas as review prompts rather than confirmed requirements and marks non-digital dimensions not applicable.
- [x] Build Readiness Radar evidence quotes and character offsets are covered by regression tests.
- [ ] Run all 32 Playwright scenarios in a browser-enabled environment.
- [ ] Complete full TypeScript type checking, ESLint and Next.js production build after installing locked dependencies.
- [ ] Verify live Groq inference with the team's own server-side API key.
- [ ] Deploy and test the anonymous judge journey in a private/incognito browser window.
