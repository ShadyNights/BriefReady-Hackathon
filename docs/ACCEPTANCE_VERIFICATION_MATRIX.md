# Acceptance Verification Matrix

**Feature version:** 1.5.1  
**Team:** Code Armour  
**Product:** BriefReady

## Purpose

The Acceptance Verification Matrix converts eligible, source-validated Confirmed requirements into editable verification drafts. It helps an implementation team prepare a test or inspection approach without implying that the test has already run or that the client has approved a measurable pass/fail criterion.

## Derivation rules

1. Only requirements with status `Confirmed` are eligible.
2. Only positive or negative polarity is eligible. Conditional requirements are excluded because their condition has not been resolved.
3. Every item must have an exact evidence string, valid source character offsets and a statement equal to the evidence substring.
4. Only supported requirement categories are accepted. Generic `Other` statements do not create a case unless the domain model explicitly marks them as a deliverable.
5. Negative requirements create an **Exclusion verification** draft, not a positive deliverable test.
6. Unclear and Missing items are not added to the matrix.
7. Priority is a deterministic review cue based on requirement content/category; it is not a probability, risk certification or guarantee.

## Editable fields and review state

The user may edit: `verificationMethod`, `expectedObservation`, `acceptanceCriteria`, `testDataNotes` and `notes`. Each editable string is bounded to 2,000 characters. Requirement identifiers, source evidence, source offsets, polarity, category and generated IDs are immutable through the update function.

A case begins in `draft` state. A user may mark it `reviewed`. Editing any verification content returns the case to `draft`; this invariant is enforced in the domain function even if a caller attempts to combine a content edit with `reviewStatus: "reviewed"`. Explicit review is required again. Generated case IDs include the source array index so duplicate requirement IDs cannot collide. The review marker records a user action in the active browser session; it is not a signature, approval by the client or proof of test execution.

## Acceptance criteria safeguards

The matrix may suggest a general verification approach and expected observation. It must not invent: measured performance targets, test-data values, environments that were not supplied, test execution results, pass/fail thresholds or client-approved acceptance terms. Where the request does not provide measurable criteria, the draft must say that criteria are to be agreed. Test data and environment details remain `To be defined` until the team supplies them.

## Architecture

- Domain derivation: `src/lib/verification-matrix.mjs`
- Type declarations: `src/lib/verification-matrix.d.mts`
- Shared result types: `src/contracts/briefready.ts`
- UI: `src/features/verification/VerificationMatrixPanel.tsx`
- Integration: `src/lib/core.mjs` derives the matrix in `buildResult`, so the Groq and deterministic demo modes share the same post-validation derivation.
- Tests: `tests/verification-matrix.test.mjs`
- Browser scenarios: `e2e/briefready.spec.ts`

## Data lifecycle and limitations

The matrix remains in active browser state only. There is no account, database, test runner, issue tracker, CI test integration, client signature or external approval integration. The feature prepares a reviewable plan; it does not execute verification or certify implementation quality.

## Release evidence

The v1.5.1 source suite includes 19 verification-matrix tests. Two additional regressions enforce review reset even when an edit is submitted together with a reviewed status, and prevent duplicate source requirement IDs from creating colliding verification case IDs. Three additional Playwright scenarios are specified for positive editing/review, exclusion verification and standalone copy. The browser scenarios are not reported as executed until they run successfully in a browser-enabled environment.
