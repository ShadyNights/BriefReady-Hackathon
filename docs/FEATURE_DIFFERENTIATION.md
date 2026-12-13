# BriefReady — Product Differentiation and Code Armour Strengths

## Product thesis

BriefReady is not another AI summariser. Its core proposition is to turn informal project requests into evidence-backed requirements, make unresolved decisions visible before scope is agreed, and preserve a traceable comparison when a client later changes the request.

The product differentiates through seven connected capabilities:

1. **AI-assisted extraction with deterministic evidence verification** — a Groq model proposes structured requirements, but the server validates schemas, exact source quotations, offsets and polarity before the result is used.
2. **ScopeGuard** — deterministic contradiction, requirement-coverage and decision-impact analysis that makes scope conflicts and open decisions visible.
3. **Secure Intake Shield** — a browser-local heuristic scan for selected secrets and personal contact patterns, with explicit user-controlled redaction or acknowledgement before sending flagged text unchanged.
4. **Client Decision Ledger** — the user can capture answers to clarification questions and explicitly mark each response as reviewed. This closes the clarification loop without sending messages or making automatic scope commitments.
5. **Build Readiness Radar** — a deterministic, source-grounded review of ten engineering dimensions, clearly distinguished from certification or feasibility approval.
6. **Scope Drift Sentinel** — a deterministic comparison of two validated requirement snapshots, retaining exact source spans and classifying restatements, potential changes, explicit direction conflicts, additions and not-restated items without automatically rewriting scope.
7. **Acceptance Verification Matrix** — editable test and inspection drafts derived only from source-validated Confirmed positive or negative requirements. It includes separate exclusion checks, immutable evidence, collision-free case identifiers and a domain-enforced human review reset when content changes. It never claims tests have run or client acceptance criteria are approved.

## How this reflects Code Armour's engineering strengths

| Strength | Product expression | Trust boundary |
|---|---|---|
| AI/ML engineering | Groq structured extraction and contextual requirement analysis | Model output is untrusted until validated; it cannot approve scope |
| Cybersecurity | Secure Intake Shield, source validation, request guards, origin checks and secret-safe provider configuration | Input scanner is heuristic, not enterprise DLP; users review before sending |
| Backend engineering | Shared contracts, deterministic domain functions, provider adapter, streamed body limits, rate controls and testable state transitions | MVP uses session-only state; multi-instance throttling and production observability require deployment configuration |
| Product thinking | Confirmed/Unclear/Missing separation, conflict resolution questions and a human-reviewed decision ledger | No inferred client approval, price, deadline or contractual commitment |

## Scope Drift Sentinel state and comparison model

Scope Drift Sentinel is a two-snapshot review, not a version-control or approval system. The user analyses a baseline request, pastes a later client update and sends that update through the same validation and Groq provider path. The deterministic comparator then verifies each evidence span against its own source snapshot and performs one-to-one heuristic matching.

- `retained`: a closely matching source-backed requirement appears in both snapshots with the same polarity.
- `changed`: related wording or conditional status differs and requires review.
- `conflict`: an explicitly positive requirement is reversed to negative, or vice versa.
- `added`: a source-backed item appears only in the follow-up; it is not approved scope.
- `not-restated`: no sufficiently similar item appears in the update. This does not mean the client removed, withdrew or rejected the baseline requirement.

The text-overlap score is a matching heuristic, not semantic proof or a model confidence score. Both original snapshots remain immutable. The report never updates the brief or marks a change as accepted. The snapshots and report are session-only.

## Client Decision Ledger state model

```text
awaiting
  └─ user records a non-empty response → received
       ├─ user explicitly reviews → reviewed
       ├─ user edits response → received
       └─ user clears response → awaiting
reviewed
  ├─ user edits response → received
  └─ user reopens review → received
```

This is a record of the user's review action, not cryptographic evidence of client identity or legal approval. No client identity verification, e-signature, messaging delivery or durable audit storage is claimed.

## Build Readiness Radar

The deterministic radar covers architecture/platform, security/access, data privacy, integrations, performance, reliability, deployment, testing/acceptance, accessibility and AI governance. It extracts concrete source signals and raises unresolved decisions; it is not architecture approval, security certification, legal advice or a feasibility assessment.

## MVP boundaries retained

- One pasted project request per active analysis session.
- Original request remains the source of evidence.
- Confirmed and Unclear requirements must have exact source quotations.
- Missing information is an omission, not an assumed deliverable.
- Draft brief is generated from confirmed information only.
- Clarification tasks remain separate from confirmed deliverables.
- Brief, checklist, questions, ScopeGuard report, Build Readiness report, Scope Drift report and decision notes are editable/copyable where appropriate.
- Groq is the hosted model provider; its API key is server-side.
- No accounts, persistent project database, CRM, client messaging, payment or project-management integrations.

## Known limitations

- ScopeGuard uses selected deterministic phrase/polarity patterns, not general formal verification.
- Coverage and impact maps are planning aids, not completeness, legal, cost or duration certifications.
- Secure Intake Shield detects selected patterns and cannot guarantee identification of all sensitive information.
- Decision ledger notes and Scope Drift snapshots/reports are session-only; browser refresh/close can discard them.
- Scope Drift matching is heuristic. It can miss paraphrases or surface false candidate matches; every comparison requires human review, and absence from a follow-up is not evidence of removal.
- A user-marked reviewed answer is not independently verified as originating from the client and does not automatically update confirmed requirements.
- Live Groq behavior, framework production build, browser automation and deployment must be verified in an environment with dependencies, credentials and a browser installed.


## Build Readiness Radar — Engineering Readiness Intelligence

Build Readiness Radar adds a deterministic, source-grounded review of ten technical dimensions: architecture/platform, security/access control, data privacy/lifecycle, integrations/dependencies, performance/scalability, reliability/recovery, deployment/operations, testing/acceptance, accessibility/inclusive UX, and AI governance/human oversight.

For each dimension, the engine reports one of four states: `Addressed in request`, `Needs clarification`, `Not mentioned`, or `Not applicable`. Detected source signals include exact quotations and character offsets. A strong signal means that the request states at least one concrete detail; it does not prove the design is complete or appropriate. `Not mentioned` is a review prompt and not a new confirmed requirement. Non-digital requests are not burdened with irrelevant technical questions, and the AI-governance dimension is marked not applicable when the source does not describe an AI system.

This capability reflects Code Armour's engineering strengths in backend/system design, cybersecurity and AI governance while preserving BriefReady's evidence-first rule. It is not a technical feasibility certificate or security audit.
