# Scope Drift Sentinel

## Purpose

Scope Drift Sentinel compares a previously analysed client request with a later client update. It helps a freelancer identify restated requirements, potential changes, explicit direction reversals, follow-up-only items and baseline items that are not restated. It does not act as a contract amendment or scope-approval system.

## User workflow

1. Analyse the original request using the normal BriefReady workflow.
2. Open **Scope changes** in the results workspace.
3. Paste a later client message.
4. Review Secure Intake Shield findings; redact locally or explicitly acknowledge unchanged flagged text.
5. Submit the update. The same `/api/analyze` route performs server-side validation and Groq analysis if `GROQ_API_KEY` is configured.
6. Review the comparison report and both evidence quotations.
7. Copy the report if required. Any resulting scope decision remains with the user and client.

## Status definitions

| Status | Meaning | Does not mean |
|---|---|---|
| `retained` | A closely matching requirement appears in both requests with the same polarity. | Client approved or reaffirmed contractual scope. |
| `changed` | Related wording, detail or condition differs. | A change was accepted. |
| `conflict` | The follow-up explicitly reverses positive/negative direction. | The follow-up automatically takes precedence. |
| `added` | A source-backed item appears only in the follow-up. | It is approved or included in agreed scope. |
| `not-restated` | No sufficiently similar item appears in the follow-up. | It was removed, withdrawn, rejected or deleted. |

## Implementation

- `src/lib/scope-delta.mjs`: pure deterministic comparison and serialization.
- `src/lib/scope-delta.d.mts`: type declarations for TypeScript callers.
- `src/features/delta/ScopeDeltaPanel.tsx`: input, Secure Intake preflight, analysis request, comparison UI and report copy.
- `src/contracts/briefready.ts`: shared comparison types.
- `src/components/BriefReadyApp.tsx`: tab registration and export integration.
- `tests/scope-delta.test.mjs`: 15 deterministic tests.
- `e2e/briefready.spec.ts`: three Scope Drift browser scenarios (part of 26 total scenarios).

## Matching and evidence rules

The comparator accepts two `AnalysisResult`-shaped snapshots. It only uses requirement objects whose source quotation exactly matches their source offsets in the corresponding `originalRequest`. It filters nested duplicate spans where polarity and category agree, then generates token-normalised comparisons with category compatibility. Matching is deterministic and one-to-one. A polarity reversal from explicit positive to explicit negative (or vice versa) is surfaced as a conflict. Conditional changes are not silently treated as retained.

The overlap percentage shown in the UI is a text-matching heuristic, not a probability, semantic confidence score or model output. Both source quotations are displayed so a person can review the match. Malformed comparison records are rejected unless status, polarity, statement, category, source offsets and exact evidence are valid.

## Security and privacy

- Follow-up text passes through the browser-local Secure Intake Shield before submission.
- User redaction is performed locally and requires an explicit action.
- Acknowledgement is required before sending flagged text unchanged.
- The server-side analysis route applies the same origin, byte-size, rate-limit, schema and provider controls as the original request.
- Groq credentials are never sent to the browser.
- No new database, account, messaging or persistent history is introduced.
- Follow-up text and report exist in current browser session state only.

## Known limitations

The matcher can miss paraphrases with low token overlap or produce a candidate match where similar terms are used in different contexts. The output is a review aid only. It does not infer client intent from silence, verify who authored a message, identify legal acceptance or automatically update a project brief.
