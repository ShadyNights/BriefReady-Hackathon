# BriefReady — Team Code Armour

### Evidence-Based Project Brief Generation & Scope Assurance Platform

**Turn informal client requests into structured, evidence-backed project requirements.**

BriefReady helps engineering teams understand what clients actually requested before committing to development. It combines AI-assisted requirement extraction with deterministic evidence validation, contradiction detection, engineering readiness analysis, sensitive-input protection, and scope-change verification.

**Core capabilities**
- Evidence Ledger — trace requirements to exact client statements.
- ScopeGuard — identify contradictions and unresolved scope decisions.
- Secure Intake Shield — detect sensitive information before AI processing.
- Build Readiness Radar — assess engineering readiness across ten dimensions.
- Client Decision Ledger — track client responses and human review.
- Scope Drift Sentinel — compare original requirements with subsequent changes.
- Acceptance Verification Matrix — create source-backed verification plans.

**Live Demo:** https://briefready-hackathon.netlify.app/

**Repository:** https://github.com/ShadyNights/BriefReady-Hackathon

**Team:** Code Armour

*Evidence first. Clarity before commitment.*

---

> **Core principle:** Never present an assumption as a client-confirmed requirement. Make uncertainty visible before work begins.

## 1. What is implemented

- Paste one project request and preserve the original wording.
- Extract atomic Confirmed and Unclear requirement items, with positive, negative and conditional polarity.
- Classify relevant absent project-information fields as Missing.
- Show exact source quotations for Confirmed and Unclear items.
- Verify exact quotations and compute source character offsets server-side before returning model output; reject repeated quotations when their source contexts imply conflicting polarity.
- Detect common vague terms and explain the unresolved decision.
- Draft a structured brief from Confirmed items only; unresolved fields remain `To be confirmed`.
- Keep confirmed deliverables separate from clarification tasks.
- Generate prioritised client questions and allow the user to edit them.
- Edit the brief, checklist entries and questions; source evidence remains read-only to preserve traceability.
- Copy the original request, requirement review, brief, checklist, questions, ScopeGuard report, Build Readiness report, Scope Drift report, Acceptance Verification Matrix or all results.
- Mark a Missing field as not applicable.
- Handle invalid input, bounded streamed request bodies, cross-origin requests, model errors, rate limits, cancellation and timeouts.
- Session-only operation: no login, database, account, or persistent project history.
- Professional dark-minimal responsive interface, arrow-key accessible tabs, keyboard-accessible controls, evidence navigation/highlighting, reduced-motion support, stale-result detection and clear human-review messaging.
- **ScopeGuard Scope Integrity Engine:** deterministic contradiction detection, a 13-dimension requirement coverage map and a decision-impact map linking open decisions to scope, cost, schedule, architecture, security, quality and operational workstreams.
- Conflict questions are elevated into the prioritised client-question list; both exact opposing source spans remain visible and the system never chooses which instruction takes precedence.
- **Secure Intake Shield:** a browser-local preflight scan for common credential patterns, email addresses and phone numbers before the request is sent to Groq. Users can redact detected values locally or explicitly acknowledge that they want to proceed with the text unchanged.
- **Client Decision Ledger:** record client answers beside each generated clarification question, track `Awaiting response`, `Response captured` and `Reviewed by you`, and require explicit human review. Editing a response resets its review state. Notes remain session-only and never change confirmed scope automatically.
- **Build Readiness Radar:** a deterministic, ten-dimension engineering review for architecture/platform, security/access, data privacy, integrations, performance, reliability, deployment/operations, testing/acceptance, accessibility and AI governance. It distinguishes `Addressed in request`, `Needs clarification`, `Not mentioned` and `Not applicable`, displays exact source phrases for detected signals, and gives a review question for unresolved areas. It is a decision-support tool, not a technical, legal or security certification.
- **Scope Drift Sentinel:** compare a validated baseline analysis with a later client update. It classifies source-backed items as restated, potential changes, explicit direction conflicts, additions or not restated. Both snapshots retain exact evidence quotations and offsets. The comparator is deterministic and heuristic; it does not prove semantic equivalence, automatically remove omitted scope or approve a change. A follow-up request passes through the same server-side validation and Groq analysis path.
- **Acceptance Verification Matrix:** derive editable verification drafts only from source-validated Confirmed requirements. Positive requirements and explicit exclusions receive distinct verification approaches; every draft retains its source quote and offsets. Teams can edit the verification method, expected observation, proposed acceptance basis, test-data notes and team notes, then mark a draft reviewed. Unclear and conditional items are excluded. The feature never invents measured pass/fail thresholds, test data, execution results or client-approved acceptance criteria.
- The local sensitive-input detector masks matched values in the interface and uses heuristic patterns only. It can produce false positives and cannot guarantee that all secrets or personal data are detected.
- Scope coverage labels distinguish addressed, needs clarification and not mentioned. They are a review aid, not a completeness certification; decision-impact tags are not cost or duration estimates.

## 2. Technology

| Layer | Implementation |
|---|---|
| Web app | Next.js App Router 16.5.1, React 19.3.1, TypeScript |
| Styling | Tailwind CSS 4.3.5 foundation plus custom responsive design system |
| Icons | lucide-react |
| Request/output validation | Zod 4.6.7 |
| AI inference | Groq Cloud Chat Completions API with strict JSON Schema output |
| Evidence verification | Deterministic TypeScript/JavaScript exact-substring and offset checks |
| Scope intelligence | Deterministic ScopeGuard conflict, coverage and decision-impact engine |
| Engineering readiness | Deterministic ten-dimension Build Readiness Radar with exact source spans and clarification prompts |
| Scope change review | Scope Drift Sentinel with deterministic two-snapshot comparison and explicit not-restated handling |
| Verification planning | Source-backed Acceptance Verification Matrix with editable review drafts, distinct exclusion checks, immutable evidence, enforced review reset and collision-free case IDs |
| Sensitive-input preflight | Client-side heuristic detector and explicit local redaction |
| Rule fallback | Local deterministic phrase/pattern analyser (clearly labelled in the UI) |
| Unit/domain tests | Node.js built-in test runner |
| Browser tests | Playwright Test |
| Hosting | Vercel or another Node-compatible host |
| Data storage | Browser memory for the active session; no application database |

Groq AI inference is a technical runtime dependency, not a CRM, messaging or project-management integration. No third-party business workflow integrations are included.

## 3. Prerequisites

- Node.js 22 LTS or later.
- npm 10 or later.
- A modern browser.
- A Groq Cloud API key for contextual AI analysis. The key must be configured on the server and must never be placed in client-side code. Create a key at https://console.groq.com/keys.

## 4. Run locally — Windows PowerShell

1. Extract the ZIP archive.
2. Open the extracted `BriefReady-Code-Armour` folder in VS Code.
3. Open Terminal → New Terminal.
4. Check Node and npm:

   ```powershell
   node -v
   npm -v
   ```

5. Install dependencies:

   ```powershell
   npm install
   ```

6. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env.local
   ```

7. (Optional) Open `.env.local` and set the server-side AI provider values:

   ```env
   GROQ_API_KEY=your_actual_groq_secret_key
   GROQ_MODEL=openai/gpt-oss-20b
   ```

   Keep the value private. Do not commit `.env.local` to GitHub. If no API key is configured, the application uses its clearly labelled deterministic demo analyser.

8. Start the development server:

   ```powershell
   npm run dev
   ```

9. Open `http://localhost:3000`.

To stop the local server, press `Ctrl + C` in the terminal.

## 5. Configure Groq AI mode

The provider adapter calls Groq Cloud over HTTPS at its fixed API endpoint:

```text
POST https://api.groq.com/openai/v1/chat/completions
```

The app uses Groq's Chat Completions endpoint and its documented OpenAI-compatible request format with strict JSON Schema Structured Outputs. The default model is `openai/gpt-oss-20b`, which Groq currently documents as supporting strict Structured Outputs and lists in its production model catalogue. The server validates every response with Zod and independently verifies Confirmed/Unclear quotations against the original request. A missing quotation, a paraphrase presented as evidence or an ambiguous repeated phrase is rejected. Source offsets are computed by the server; model-supplied offsets are never trusted.

The application allow-lists the following models documented by Groq for strict Structured Outputs: `openai/gpt-oss-20b` (default), `openai/gpt-oss-120b`, `qwen/qwen3.8-27b` and `meta-models/muse-spark-open`. Availability may also depend on the Groq account and model lifecycle. The API base URL is intentionally fixed in server code; user-configurable provider URLs are not accepted, reducing SSRF and misconfiguration risk.

Environment variables:

| Variable | Required | Default | Purpose |
|---|---:|---|---|
| `GROQ_API_KEY` | For Groq AI mode | unset | Server-side Groq Cloud secret; never expose it to the browser |
| `GROQ_MODEL` | No | `openai/gpt-oss-20b` | Allow-listed Groq model supporting strict Structured Outputs |
| `BRIEFREADY_RATE_LIMIT_PER_MINUTE` | No | 12 | Per-process IP request throttle |
| `BRIEFREADY_CLIENT_IP_HEADER` | No | `x-real-ip` | Trusted proxy header used to identify a client; accepted values are `x-real-ip`, `cf-connecting-ip` and `x-vercel-forwarded-for`. Configure only when the hosting proxy overwrites the header. |
| `BRIEFREADY_PROVIDER_TIMEOUT_MS` | No | 30,000 | Groq request timeout, clamped to 5–60 seconds; invalid values fall back to 30 seconds |

When GROQ_API_KEY is configured but Groq fails, the app returns a recoverable error. It does **not** silently switch to demo mode and claim that AI analysis succeeded.

## 6. Commands

```powershell
npm run dev       # Local development
npm run test      # Domain and evidence-integrity tests
npm run typecheck # TypeScript type checking
npm run lint      # ESLint
npm run build     # Production build
npm run start     # Run production build
npm run test:e2e  # Browser-level Playwright tests
npm run verify    # Unit tests + typecheck + lint + production build
```

Install the Playwright browser once before running end-to-end tests:

```powershell
npx playwright install chromium
npm run test:e2e
```

## 7. Endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/analyze` | Validate one request, analyse it, validate source evidence and return the structured result |
| `GET` | `/api/health` | Non-sensitive health and analysis-mode status |

The analysis endpoint does not log the submitted request body or evidence quotations. Responses are marked `no-store`.

## 8. Deploy to Vercel

1. Create a GitHub repository under the team's account.
2. Push the complete source code. Confirm `.env.local` is not tracked.
3. Import the repository into Vercel.
4. Set the production environment variables in Vercel → Project → Settings → Environment Variables.
5. Set `GROQ_API_KEY` and, optionally, `GROQ_MODEL` for Groq AI mode. Alternatively, omit the key to publish the labelled demo analyser for a no-secret demonstration.
6. Deploy and wait for the production build to pass.
7. Open `/api/health` and check `status` and `analysisMode`.
8. Open the project URL in an incognito/private window.
9. Complete the entire central journey: paste → analyse → evidence review → edit brief → checklist → questions → copy.
10. Repeat with a vague request, a nearly complete request, an underspecified request and a prompt-injection string.
11. Check the deployed API can reach Groq Cloud. Never put the provider key into browser JavaScript.

A live deployment URL is not included in this source archive. The team must connect its own GitHub and hosting account and configure `GROQ_API_KEY` if it wants live Groq model-assisted analysis.

## 9. Privacy and security notes

- The MVP has no user accounts, database, history or server-side document retention.
- The original request is sent to the Groq Cloud inference provider in Groq AI mode. Review Groq's data-processing, retention and training terms before public use.
- In demo mode, analysis is performed locally on the server using the deterministic rule analyser; no model API is called.
- Do not paste credentials, payment card details, API keys or unnecessary personal information.
- Groq credentials are server-only environment variables (`GROQ_API_KEY`).
- Model input is explicitly delimited as untrusted source text. The model receives no tools or external-action permissions.
- Model output is schema-validated, then quotation spans are verified against the original request.
- The app applies security response headers, an enforced 48 KiB streamed JSON body limit, same-origin/fetch-metadata checks, provider response-size limits, provider timeouts, request cancellation and a bounded per-process throttle.
- Client identity uses only a configured allow-listed proxy header. The proxy must overwrite that header; do not trust client-supplied forwarded headers.
- The built-in throttle is process-local. For multi-instance production deployment, add provider/platform-level rate limiting (for example, an edge firewall or shared rate-limit store) and usage alerts.
- Human review is required. The app does not send client messages or approve project scope.
- Session-only edits may be lost on refresh or when the tab is closed. Copy the result before leaving.
- Review legal applicability of India's DPDP Act/Rules and any other relevant privacy obligations before public launch. This code is not a legal compliance certification.

## 10. Engineering quality audit

See [`docs/QUALITY_AUDIT.md`](docs/QUALITY_AUDIT.md) for the audit, [`docs/GROQ_PROVIDER.md`](docs/GROQ_PROVIDER.md) for the Groq adapter, [`docs/FEATURE_DIFFERENTIATION.md`](docs/FEATURE_DIFFERENTIATION.md) for the product differentiators, and [`docs/SCOPE_DRIFT_SENTINEL.md`](docs/SCOPE_DRIFT_SENTINEL.md) for the two-snapshot comparison model, [`docs/ACCEPTANCE_VERIFICATION_MATRIX.md`](docs/ACCEPTANCE_VERIFICATION_MATRIX.md) for verification planning, and [`docs/RELEASE_REPORT_v1.5.1.md`](docs/RELEASE_REPORT_v1.5.1.md) for the current release evidence.

## 11. Verification status

The source-only Node.js suite currently contains **164 passing tests**: 49 core/domain, 22 Build Readiness Radar, 12 HTTP/security guards, 18 Groq adapter, 9 Secure Intake Shield, 9 ScopeGuard, 11 Client Decision Ledger, 15 Scope Drift Sentinel and 19 Acceptance Verification Matrix tests. The Playwright specification contains **32 browser scenarios**, but browser execution has not been completed in this environment. A TypeScript/TSX/MTS syntax parser pass, local import resolution check, JavaScript syntax check and PostCSS stylesheet parse were also performed; these are source-level checks, not framework compilation or runtime verification. Full type checking, ESLint, Next.js production build, Playwright execution, live Groq inference and public deployment remain unverified because the npm registry timed out during dependency installation. A transitive dependency lockfile has not yet been generated. In a network-enabled environment, first run `npm install` to resolve dependencies and create `package-lock.json`; commit that lockfile, then use `npm ci` for clean reproducible installs. Run `npm run verify` and `npm run test:e2e` before describing the application as production-released.

## 12. Scope exclusions

Not included in the MVP: login, registration, user accounts, database, saved projects, project history, CRM, email, WhatsApp, messaging, payments, calendars, file storage, team collaboration, project management, quotation/estimation, contract generation, automatic client sending, automatic approval, and exports to PDF/DOCX.

These exclusions preserve the agreed Round 1 product boundary.

## 13. Three substantial Round 3 improvements

1. **Collaborative client review and approval:** secure share links, client comments/answers, explicit approvals and a decision history.
2. **Advanced requirements intelligence:** conflict/dependency detection, hidden scope implications, incomplete acceptance criteria and a measured evaluation dataset.
3. **Professional handoff and documentation:** downloadable PDF/DOCX, scope statements, acceptance criteria, milestone breakdowns and a requirements decision log generated from approved content.

## 14. Round 2 submission preparation

See [`docs/ROUND2_SUBMISSION_TEMPLATE.md`](docs/ROUND2_SUBMISSION_TEMPLATE.md). Do not invent a public URL or claim Groq AI mode, research, user tests or deployment succeeded until you have performed and verified those actions.

## 15. Repository layout

```text
src/
  app/
    api/analyze/route.ts       # Analysis endpoint
    api/health/route.ts        # Health endpoint
    globals.css                # Responsive design system and interaction states
    layout.tsx                 # Root layout and metadata
    loading.tsx                # Accessible route loading state
    error.tsx                  # Recoverable route-level error state
    not-found.tsx              # Branded not-found recovery page
    page.tsx                   # Main application route
  components/
    BriefReadyApp.tsx          # Workflow orchestration and session state
    ui/CopyControl.tsx         # Clipboard action and compatibility fallback
  contracts/
    briefready.ts              # Shared domain and UI contracts
  features/
    analysis/                  # Requirement and Missing-decision cards
    integrity/                 # ScopeGuard contradiction, coverage and impact workspace
    security/                  # Secure Intake Shield warning and redaction controls
    brief/                     # Editable brief fields
    checklist/                 # Interactive checklist rows
    questions/                 # Editable questions, priorities and Client Decision Ledger
    readiness/                 # Build Readiness Radar technical review panel
    delta/                     # Scope Drift Sentinel comparison workspace
    verification/              # Source-backed Acceptance Verification Matrix and review UI
  lib/
    core.mjs                   # Domain rules, polarity, evidence checks and result derivation
    scope-integrity.mjs        # Deterministic contradiction, coverage and decision-impact analysis
    intake-security.mjs        # Browser-local sensitive input preflight and explicit redaction
    decision-ledger.mjs        # Session-only client response and human-review state transitions
    readiness-radar.mjs        # Ten-dimension deterministic engineering-readiness review
    scope-delta.mjs            # Evidence-backed comparison of two validated scope snapshots
    verification-matrix.mjs    # Confirmed-scope verification drafts and human-review state
    http-guards.mjs            # Streamed body, origin and trusted-proxy validation
    model-schema.ts            # Zod model response validation
    provider.ts                # Server-side LLM adapter
    rate-limit.mjs             # Bounded process-local request throttle
tests/
  core.test.mjs                # Requirement/domain regression tests
  http-guards.test.mjs         # HTTP boundary and rate-limit tests
  groq-client.test.mjs         # Groq API adapter contract and failure-path tests
  intake-security.test.mjs     # Secure Intake Shield tests
  scope-integrity.test.mjs     # ScopeGuard tests
  decision-ledger.test.mjs     # Client Decision Ledger state tests
  readiness-radar.test.mjs     # Build Readiness Radar evidence tests
  scope-delta.test.mjs         # Scope Drift Sentinel comparison tests
  verification-matrix.test.mjs # Acceptance Verification Matrix derivation/edit tests
e2e/
  briefready.spec.ts           # 32 browser-level workflow and interaction scenarios
docs/                          # Architecture, security, testing, audit and submission docs
CHANGELOG.md                   # Version history
```

---

**Team:** Code Armour  
**Product:** BriefReady  
**Release:** v1.5.1 / Verification Matrix state-integrity hardening


## v1.5.2 local development fixes

This release addresses two issues observed on the team's Windows/LAN setup:

- ESLint now uses the native `eslint-config-next` flat-config exports instead of `FlatCompat`, which was crashing while serializing the legacy React plugin configuration.
- Next.js development HMR explicitly allows the LAN hostname `10.170.29.5` shown in the team's log. If the machine's LAN IP changes, update `allowedDevOrigins` in `next.config.ts` to that exact hostname; do not use a wildcard.
- The responsive workspace now changes the desktop fixed sidebar into a compact horizontal navigation bar on tablet and mobile, moves the source panel below the main result on narrow screens, and reflows the workflow and result cards.

### Verify on Windows PowerShell

```powershell
npm install
npm run test
npm run typecheck
npm run lint
npm run build
npm run dev -- --hostname 0.0.0.0
```

Open `http://localhost:3000` on the development machine. For another device on the same LAN, open `http://10.170.29.5:3000` while the machine is on the same network. The dev-origin allow-list only affects Next.js development resources such as HMR; it is not an API or production hosting setting.

If `npm run lint` still fails, capture `npx eslint --version`, `npm ls eslint eslint-config-next eslint-plugin-react`, and the complete error. Do not delete the lockfile or disable lint rules as a workaround.


## Production deployment

See [the production deployment runbook](docs/DEPLOYMENT.md) for environment configuration, Docker deployment, HTTPS/proxy requirements and post-deployment smoke checks. The Docker image exposes `/api/health` as a liveness probe.
