# ScopeGuard — BriefReady Scope Assurance Engine

## Purpose

Most brief generators summarise a request. ScopeGuard adds a deterministic assurance layer that helps the freelancer inspect whether the request contains opposing directions, which major project dimensions are not yet addressed, and which workstreams may be affected by open decisions. It is designed around Code Armour's AI/ML, cybersecurity and backend-engineering strengths.

## Product capabilities

### 1. Evidence ledger (existing core, made more actionable)

Every Confirmed and Unclear requirement remains connected to a validated exact quotation and server-computed source offsets. ScopeGuard uses the same requirement IDs; it does not create independent unsupported evidence.

### 2. Contradiction detector

The deterministic detector checks selected high-impact concepts (authentication, payments, admin interface, analytics, notifications, tracking, cookies and patient/medical data) for both positive and negative polarity. When both directions are present, the engine records the two requirement IDs and source spans, shows both quotations and generates a client clarification question. It never decides which instruction wins.

The detector is intentionally conservative and concept-limited. It is not a general natural-language theorem prover; absence of a detected conflict is not proof that no contradiction exists.

### 3. Requirement coverage map

Thirteen dimensions are reviewed: project objective, audience, deliverables, functional requirements, content/assets, design/experience, technical constraints, integrations/data sources, timeline/budget, responsibilities/approvals, acceptance, security/privacy and operations/handover. Each dimension is shown as:

- `Addressed in request` — at least one matching Confirmed requirement exists. This does not imply completeness.
- `Needs clarification` — an Unclear or linked Missing decision exists.
- `Not mentioned` — no matching source requirement or Missing decision was detected; users must decide whether the dimension applies.

These labels are review aids, not a maturity score or certification.

### 4. Decision-impact map

Every unresolved requirement and Missing decision is mapped to relevant workstreams (for example, scope, cost, schedule, architecture, security/privacy, UX/accessibility, quality, acceptance, dependencies, responsibilities and operations). The mapping is rule-based and the UI explicitly states that it is not a cost or timeline estimate.

### 5. Secure Intake Shield

Before the request is sent to Groq, the browser runs pattern checks for selected secrets and contact details. The UI masks match values, explains that results are heuristic, and offers two explicit paths: redact the detected values locally or acknowledge that the original text will be sent. Redaction replaces the actual input text; subsequent evidence quotes and offsets are based on the redacted text.

The scanner is not a full DLP control and can miss sensitive data or flag harmless values. User review and provider privacy due diligence remain necessary.

## Technical design

- `src/lib/scope-integrity.mjs`: pure deterministic domain calculations; no network or storage.
- `src/lib/intake-security.mjs`: browser-safe pattern detection and local replacement utilities.
- `src/features/integrity/ScopeIntegrityPanel.tsx`: interactive conflict, coverage and impact workspace.
- `src/features/security/SecureIntakePanel.tsx`: sensitive-input review, redaction and explicit acknowledgement UI.
- `src/contracts/briefready.ts`: shared typed result contracts.
- `src/lib/core.mjs`: adds derived `integrity` data and promotes conflict questions to High priority.

## Data and privacy boundary

No new database, account, project history or business integration is introduced. ScopeGuard uses the already validated analysis result. Secure Intake runs before submission in the active browser context. If the user acknowledges proceeding without redaction, the original request is still transmitted to the configured Groq provider when AI mode is enabled.

## Known limitations

- Contradiction patterns cover selected concepts, not every possible domain-specific contradiction.
- Coverage depends on categories, phrase patterns and the upstream requirement extraction; a dimension marked Addressed may still be incomplete.
- Impact tags are heuristic, not measured cost/schedule outcomes.
- Sensitive-input patterns do not detect every possible secret, personal identifier or confidential detail.
- All outputs require human review.

## Acceptance criteria

1. Conflict items contain both evidence quotations and valid requirement references.
2. Each conflict creates a high-priority clarification question.
3. A standalone exclusion does not create a conflict.
4. Coverage state and linked IDs are consistent with the validated result.
5. Impact items link to an existing requirement or Missing decision.
6. Not-applicable Missing decisions do not remain in the impact set after the user toggles them.
7. Sensitive matches are masked in the warning UI.
8. Redaction occurs locally and updates the actual submitted source text.
9. The user must explicitly acknowledge sending flagged text without redaction.
10. All new behaviours have regression tests.
