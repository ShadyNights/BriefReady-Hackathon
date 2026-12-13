"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  AlertCircle, AlertTriangle, ArrowRight, ArrowUpRight, Check, CheckCheck, CheckCircle2, FileCheck2,
  FileText, HelpCircle, Layers3, ListChecks, LoaderCircle, LockKeyhole, MessageSquareText,
  Plus, RotateCcw, ShieldCheck, WandSparkles, X, ClipboardCheck, Activity, GitCompareArrows
} from "lucide-react";
import type { AnalysisResult as Result, Brief, ChecklistItem, Question, Requirement, Status, AnalysisTab as Tab, VerificationCase } from "@/contracts/briefready";
import { CopyControl } from "@/components/ui/CopyControl";
import { TextListEditor } from "@/features/brief/TextListEditor";
import { RequirementCard } from "@/features/analysis/RequirementCard";
import { MissingDecisionCard } from "@/features/analysis/MissingDecisionCard";
import { ChecklistItemRow } from "@/features/checklist/ChecklistItemRow";
import { QuestionEditorCard } from "@/features/questions/QuestionEditorCard";
import { DecisionLedger } from "@/features/questions/DecisionLedger";
import { ScopeIntegrityPanel } from "@/features/integrity/ScopeIntegrityPanel";
import { SecureIntakePanel } from "@/features/security/SecureIntakePanel";
import { BuildReadinessPanel } from "@/features/readiness/BuildReadinessPanel";
import { ScopeDeltaPanel } from "@/features/delta/ScopeDeltaPanel";
import { VerificationMatrixPanel } from "@/features/verification/VerificationMatrixPanel";
import { redactSensitiveInput, scanSensitiveInput } from "@/lib/intake-security.mjs";
import { deriveScopeIntegrity } from "@/lib/scope-integrity.mjs";
import { applyClientResponse, getActiveDecisionQuestions, setClientResponseReviewed, setQuestionNotApplicable } from "@/lib/decision-ledger.mjs";
import { serializeVerificationMatrix, updateVerificationCase } from "@/lib/verification-matrix.mjs";

const DEMO_REQUEST = "Build a modern website for my clothing business quickly. It should have product pages and an admin panel. I need it launched next month.";
const SAMPLE_REQUESTS = [
  { label: "Clothing website", value: DEMO_REQUEST },
  { label: "Mobile app", value: "Create a simple mobile app for our fitness coaches. Users should be able to book sessions and view their progress. Make it intuitive and launch soon." },
  { label: "Business website", value: "We need a professional website for our accounting firm with a contact form and service pages. The client will provide the logo. It must be ready by 20 January 2027." }
];

const TABS = [
  { id: "review" as const, label: "Requirement review", icon: Layers3 },
  { id: "integrity" as const, label: "Scope integrity", icon: ShieldCheck },
  { id: "readiness" as const, label: "Build readiness", icon: Activity },
  { id: "brief" as const, label: "Draft brief", icon: FileText },
  { id: "checklist" as const, label: "Checklist", icon: ListChecks },
  { id: "questions" as const, label: "Client questions", icon: MessageSquareText },
  { id: "verification" as const, label: "Verification plan", icon: ClipboardCheck },
  { id: "scope-delta" as const, label: "Scope changes", icon: GitCompareArrows }
];

const QUICK_EXPORTS: Array<{ tab: Tab; label: string; icon: typeof FileText }> = [
  { tab: "brief", label: "Edit project brief", icon: FileText },
  { tab: "checklist", label: "Review checklist", icon: ListChecks },
  { tab: "questions", label: "Prepare client questions", icon: MessageSquareText },
  { tab: "readiness", label: "Review build readiness", icon: Activity },
  { tab: "verification", label: "Prepare verification plan", icon: ClipboardCheck },
  { tab: "scope-delta", label: "Compare scope changes", icon: GitCompareArrows }
];

const PRIORITY_RANK: Record<Question["priority"], number> = { High: 0, Medium: 1, Low: 2 };

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function statusClass(status: Status) {
  if (status === "Confirmed") return "status status-confirmed";
  if (status === "Unclear") return "status status-unclear";
  return "status status-missing";
}

function renderSourceEvidence(source: string, requirements: Requirement[]) {
  const spans = requirements
    .filter((item) => Number.isInteger(item.start) && Number.isInteger(item.end) && item.start >= 0 && item.end > item.start && item.end <= source.length && source.slice(item.start, item.end) === item.evidence)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping: Requirement[] = [];
  let cursor = 0;
  for (const item of spans) {
    if (item.start < cursor) continue;
    nonOverlapping.push(item);
    cursor = item.end;
  }
  const pieces: Array<{ key: string; text: string; item?: Requirement }> = [];
  cursor = 0;
  for (const item of nonOverlapping) {
    if (item.start > cursor) pieces.push({ key: `plain-${cursor}`, text: source.slice(cursor, item.start) });
    pieces.push({ key: item.id, text: source.slice(item.start, item.end), item });
    cursor = item.end;
  }
  if (cursor < source.length) pieces.push({ key: `plain-${cursor}`, text: source.slice(cursor) });
  return pieces.map((piece) => piece.item
    ? <mark key={piece.key} id={`source-${piece.item.id}`} tabIndex={-1} aria-label={`${piece.item.status} source evidence: ${piece.text}`} className={`source-highlight source-highlight-${piece.item.status.toLowerCase()}`} title={`${piece.item.status} · ${piece.item.category}`}>{piece.text}</mark>
    : <span key={piece.key}>{piece.text}</span>);
}

function locateSourceRange(start: number, end: number) {
  const container = document.querySelector<HTMLElement>(".source-text");
  if (!container || start < 0 || end <= start) return;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; start: number; end: number }> = [];
  let current = walker.nextNode();
  let total = 0;
  while (current) {
    const node = current as Text;
    const nodeEnd = total + (node.textContent?.length || 0);
    nodes.push({ node, start: total, end: nodeEnd });
    total = nodeEnd;
    current = walker.nextNode();
  }
  const startNode = nodes.find((entry) => start >= entry.start && start <= entry.end);
  const endNode = nodes.find((entry) => end >= entry.start && end <= entry.end);
  if (!startNode || !endNode) return;
  const range = document.createRange();
  range.setStart(startNode.node, start - startNode.start);
  range.setEnd(endNode.node, end - endNode.start);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  container.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
  container.focus({ preventScroll: true });
}

function makeBriefText(brief: Brief) {
  const block = (title: string, items: string[]) => `${title}\n${items.map((item) => `• ${item}`).join("\n")}`;
  return [
    "BRIEFREADY — PROJECT BRIEF",
    `Project objective\n${brief.projectObjective}`,
    block("Confirmed scope", brief.confirmedScope),
    block("Design and experience", brief.designAndExperience),
    block("Timeline and constraints", brief.timelineAndConstraints),
    block("Responsibilities", brief.responsibilities),
    block("Acceptance criteria", brief.acceptanceCriteria),
    block("Unresolved decisions", brief.unresolvedDecisions)
  ].join("\n\n");
}

function makeChecklistText(checklist: Result["checklist"]) {
  return [
    "CONFIRMED DELIVERABLES",
    ...(checklist.confirmedDeliverables.length ? checklist.confirmedDeliverables.map((item) => `${item.completed ? "[x]" : "[ ]"} ${item.text}`) : ["No confirmed deliverables were extracted."]),
    "",
    "CLARIFICATION TASKS — NOT AGREED DELIVERABLES",
    ...(checklist.clarificationTasks.filter((item) => !item.notApplicable).length ? checklist.clarificationTasks.filter((item) => !item.notApplicable).map((item) => `${item.completed ? "[x]" : "[ ]"} ${item.text}`) : ["No outstanding clarification tasks."])
  ].join("\n");
}

function makeQuestionsText(questions: Question[]) {
  const activeQuestions = getActiveDecisionQuestions(questions);
  return activeQuestions.length ? activeQuestions.map((item, index) => `${index + 1}. [${item.priority.toUpperCase()}] ${item.question}\n   Why: ${item.reason}${item.clientResponse?.trim() ? `\n   Client response: ${item.clientResponse}\n   Response review: ${item.responseStatus === "reviewed" ? "Reviewed by user" : "Captured; review required"}` : "\n   Client response: Awaiting"}`).join("\n\n") : "No clarification questions were generated.";
}

function makeReadinessText(result: Result) {
  return [
    "BRIEFREADY — BUILD READINESS RADAR",
    ...result.readiness.dimensions.map((item) => [
      `${item.label}: ${item.state} (${item.priority} priority)`,
      item.explanation,
      ...item.evidence.map((evidence) => `Source: “${evidence.quote}”`),
      item.state === "Addressed in request" || item.state === "Not applicable" ? "" : `Suggested question: ${item.question}`
    ].filter(Boolean).join("\n")),
    result.readiness.disclaimer
  ].join("\n\n");
}

function makeIntegrityText(result: Result) {
  const integrity = result.integrity;
  return [
    "BRIEFREADY — SCOPE INTEGRITY REPORT",
    `Conflicts detected: ${integrity.summary.conflicts}`,
    ...integrity.conflicts.flatMap((item) => [item.title, item.explanation, ...item.evidence.map((entry) => `${entry.polarity.toUpperCase()}: “${entry.quote}”`), `Decision required: ${item.question}`]),
    "REQUIREMENT COVERAGE",
    ...integrity.coverage.map((item) => `${item.label}: ${item.state} — ${item.explanation}`),
    "DECISION IMPACT MAP",
    ...integrity.impacts.map((item) => `${item.level.toUpperCase()} · ${item.title}: ${item.impactAreas.join(", ")} — ${item.explanation}`),
    "\nThis report is a deterministic review aid, not a completeness certification or cost/timeline estimate."
  ].join("\n\n");
}

export default function BriefReadyApp() {
  const [requestText, setRequestText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("review");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const [allowSensitiveSubmit, setAllowSensitiveSubmit] = useState(false);
  const [scopeDeltaText, setScopeDeltaText] = useState("");
  const requestTextRef = useRef("");
  const requestVersionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    requestVersionRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    requestTextRef.current = "";
    setLoading(false);
    setResult(null); setRequestText(""); setError(""); setNotice(""); setToast(""); setActiveTab("review"); setAllowSensitiveSubmit(false); setScopeDeltaText("");
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3_200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => () => {
    requestVersionRef.current += 1;
    abortControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
        event.preventDefault();
        reset();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [reset]);

  const characterCount = requestText.length;
  const securityFindings = useMemo(() => scanSensitiveInput(requestText), [requestText]);

  const counts = useMemo(() => result ? {
    confirmed: result.requirements.filter((item) => item.status === "Confirmed").length,
    unclear: result.requirements.filter((item) => item.status === "Unclear").length,
    missing: result.missingDecisions.filter((item) => !item.notApplicable).length
  } : { confirmed: 0, unclear: 0, missing: 0 }, [result]);

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`briefready-tab-${nextTab.id}`)?.focus();
  }

  function handleRequestChange(value: string) {
    requestTextRef.current = value;
    setRequestText(value);
    setScopeDeltaText("");
    setAllowSensitiveSubmit(false);
    if (abortControllerRef.current) {
      requestVersionRef.current += 1;
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setLoading(false);
      setNotice("The request changed. The previous analysis was cancelled; analyse the updated text to refresh the review.");
    }
  }

  function cancelAnalysis() {
    requestVersionRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
    setNotice("Analysis cancelled. Your original request remains available.");
  }

  function redactDetectedValues() {
    const redacted = redactSensitiveInput(requestText, securityFindings.map((item) => item.id));
    if (!redacted.redactedCount) return;
    handleRequestChange(redacted.text);
    setNotice(`${redacted.redactedCount} detected value${redacted.redactedCount === 1 ? " was" : "s were"} redacted locally. Review the updated source before analysis.`);
    setToast("Sensitive values redacted locally");
  }

  async function analyse(event?: FormEvent) {
    event?.preventDefault();
    setError(""); setNotice(""); setToast("");
    const submittedRequest = requestText;
    if (submittedRequest.trim().length < 12) {
      setError("Add a little more detail so BriefReady can review the request.");
      return;
    }
    if (submittedRequest.length > 10_000) {
      setError("This request is over the 10,000-character limit. Shorten it before analysing.");
      return;
    }
    if (securityFindings.length > 0 && !allowSensitiveSubmit) {
      setError("Review the Secure Intake Check. Redact flagged values or explicitly confirm that you want to send the request as written.");
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestVersion = ++requestVersionRef.current;
    setLoading(true);
    setNotice("Checking the request, validating source evidence and preparing the brief.");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ request: submittedRequest }),
        signal: controller.signal
      });
      let payload: { error?: string; result?: Result; notice?: string };
      try {
        payload = await response.json() as typeof payload;
      } catch {
        throw new Error("The server returned an unreadable response. Please retry.");
      }
      if (!response.ok) throw new Error(payload?.error || "The request could not be analysed. Please retry.");
      if (!payload.result) throw new Error("The analysis response was incomplete. No result was applied.");
      if (requestVersion !== requestVersionRef.current || requestTextRef.current !== submittedRequest) return;
      setScopeDeltaText("");
      setResult(payload.result);
      setNotice(payload.notice || "Analysis complete. Review the results before using them.");
      setActiveTab("review");
      window.setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }), 100);
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      if (requestVersion === requestVersionRef.current) {
        setError(caught instanceof Error ? caught.message : "An unexpected error occurred. Please retry.");
        setNotice("");
      }
    } finally {
      if (requestVersion === requestVersionRef.current) {
        setLoading(false);
        abortControllerRef.current = null;
      }
    }
  }

  function updateBrief<K extends keyof Brief>(key: K, value: Brief[K]) {
    setResult((current) => current ? { ...current, brief: { ...current.brief, [key]: value } } : current);
  }

  function updateChecklist(type: "confirmedDeliverables" | "clarificationTasks", id: string, patch: Partial<ChecklistItem>) {
    setResult((current) => current ? {
      ...current,
      checklist: {
        ...current.checklist,
        [type]: current.checklist[type].map((item) => item.id === id ? { ...item, ...patch } : item)
      }
    } : current);
  }

  function updateMissingApplicability(id: string) {
    setResult((current) => {
      if (!current) return current;
      const updated = current.missingDecisions.map((item) => item.id === id ? { ...item, notApplicable: !item.notApplicable } : item);
      const target = updated.find((item) => item.id === id);
      const checklistTasks = current.checklist.clarificationTasks.map((item) => item.linkedId === id ? { ...item, notApplicable: Boolean(target?.notApplicable) } : item);
      // Keep question identity and any recorded client response when a decision is
      // marked not applicable. Hiding is reversible; it must not erase session notes.
      let questions = current.questions.map((item) => item.linkedId === id
        ? setQuestionNotApplicable(item, Boolean(target?.notApplicable))
        : item);
      if (!target?.notApplicable && target && !questions.some((item) => item.linkedId === id)) {
        questions = [...questions, { id: `question-${target.id}`, question: target.question, priority: target.priority, reason: target.explanation, linkedId: id, responseStatus: "awaiting" }];
      }
      questions = [...questions].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
      const unresolvedLine = `Missing — ${target?.field}: ${target?.explanation}`;
      const unresolvedDecisions = target?.notApplicable
        ? current.brief.unresolvedDecisions.filter((line) => line !== unresolvedLine)
        : [...current.brief.unresolvedDecisions.filter((line) => line !== unresolvedLine), unresolvedLine];
      const integrity = deriveScopeIntegrity(current.requirements, updated, current.originalRequest);
      return { ...current, missingDecisions: updated, brief: { ...current.brief, unresolvedDecisions }, checklist: { ...current.checklist, clarificationTasks: checklistTasks }, questions, integrity };
    });
  }

  function updateQuestion(id: string, patch: Partial<Question>) {
    setResult((current) => current ? { ...current, questions: current.questions.map((item) => item.id === id ? { ...item, ...patch } : item) } : current);
  }

  function updateClientResponse(id: string, response: string) {
    setResult((current) => current ? { ...current, questions: current.questions.map((item) => item.id === id ? applyClientResponse(item, response) : item) } : current);
  }

  function updateClientResponseReview(id: string, reviewed: boolean) {
    setResult((current) => current ? { ...current, questions: current.questions.map((item) => item.id === id ? setClientResponseReviewed(item, reviewed) : item) } : current);
  }

  function updateVerification(id: string, patch: Partial<VerificationCase>) {
    setResult((current) => current ? { ...current, verificationMatrix: updateVerificationCase(current.verificationMatrix, id, patch) } : current);
  }

  function jumpToTab(tab: Tab) {
    setActiveTab(tab);
    window.setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: scrollBehavior() }), 30);
  }

  function locateEvidence(requirementId: string) {
    const sourceElement = document.getElementById(`source-${requirementId}`);
    if (!sourceElement) return;
    sourceElement.focus({ preventScroll: true });
    sourceElement.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
  }

  const reviewText = result ? [
    "ORIGINAL REQUEST", result.originalRequest,
    "REQUIREMENT REVIEW",
    ...result.requirements.map((item) => `${item.status.toUpperCase()}${item.polarity === "negative" ? " · EXCLUDED" : item.polarity === "conditional" ? " · CONDITIONAL" : ""} · ${item.statement}\nEvidence: “${item.evidence}”\n${item.rationale}`),
    "MISSING DECISIONS",
    ...result.missingDecisions.map((item) => `${item.field} · ${item.priority} priority\n${item.explanation}`)
  ].join("\n\n") : "";
  const activeCopy = result ? activeTab === "brief" ? makeBriefText(result.brief)
    : activeTab === "checklist" ? makeChecklistText(result.checklist)
    : activeTab === "questions" ? makeQuestionsText(result.questions)
    : activeTab === "integrity" ? makeIntegrityText(result)
    : activeTab === "readiness" ? makeReadinessText(result)
    : activeTab === "verification" ? serializeVerificationMatrix(result.verificationMatrix)
    : activeTab === "scope-delta" ? (scopeDeltaText || "No scope comparison has been completed.")
    : reviewText : "";
  const allResultsText = result ? [reviewText, makeIntegrityText(result), makeReadinessText(result), makeBriefText(result.brief), makeChecklistText(result.checklist), "CLIENT QUESTIONS", makeQuestionsText(result.questions), serializeVerificationMatrix(result.verificationMatrix), ...(scopeDeltaText ? [scopeDeltaText] : [])].join("\n\n---\n\n") : "";

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar" aria-label="BriefReady workspace sidebar">
        <a className="brand-lockup" href="#top" aria-label="BriefReady home">
          <span className="brand-mark"><FileCheck2 size={22} strokeWidth={2.3} /></span>
          <span className="brand-name">brief<span>ready</span><small>BY CODE ARMOUR</small></span>
        </a>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-navigation" aria-label="Workspace navigation">
          <button className="sidebar-link active" type="button" aria-label="Create a new brief" title="New brief" onClick={reset}><span className="nav-icon"><Plus size={17} aria-hidden="true" /></span><span>New brief</span><span className="nav-shortcut">⌘ N</span></button>
          <a className="sidebar-link" href="#workflow" aria-label="How BriefReady works" title="How it works"><span className="nav-icon"><Layers3 size={17} aria-hidden="true" /></span><span>How it works</span></a>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-principle">
          <span className="principle-icon"><ShieldCheck size={17} /></span>
          <strong>Scope assurance.</strong>
          <p>Evidence is traceable, contradictions stay open, and sensitive input is checked before AI processing.</p>
        </div>
        <div className="sidebar-footer"><span className="avatar">CA</span><span><strong>Code Armour</strong><small>Project workspace</small></span><span className="online-dot" /></div>
      </aside>

      <main className="main-area" id="main-content" tabIndex={-1} aria-label="BriefReady project brief workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{result ? "Brief review" : "New brief"}</strong></div>
          <div className="topbar-meta"><span className="privacy-pill"><LockKeyhole size={13} /> Session-only workspace</span><span className="topbar-divider" /><span className="team-label">TEAM CODE ARMOUR</span></div>
        </header>

        <section className="content-wrap">
          <div className="hero-block">
            <div className="eyebrow"><span className="eyebrow-line" /> CLIENT REQUEST <ArrowRight size={12} /> CLEAR SCOPE</div>
            <h1>Good projects start<br />with <em>clear requirements.</em></h1>
            <p className="hero-copy">Turn informal requests into evidence-backed scope. ScopeGuard surfaces contradictions, Build Readiness Radar exposes unresolved engineering decisions, and Secure Intake Shield checks sensitive data before the request reaches Groq.</p>
            <div className="hero-points"><span><CheckCircle2 size={15} /> Evidence ledger</span><span><CheckCircle2 size={15} /> Scope integrity map</span><span><CheckCircle2 size={15} /> Secure intake shield</span><span><CheckCircle2 size={15} /> Build readiness radar</span><span><CheckCircle2 size={15} /> Scope drift sentinel</span><span><CheckCircle2 size={15} /> Verification matrix</span></div>
          </div>

          <section className="input-card" aria-labelledby="request-heading">
            <div className="input-card-head">
              <div className="card-step"><span>01</span><span className="step-divider" /> REQUEST INPUT</div>
              <span className="limit-label">ONE REQUEST · UP TO 10,000 CHARACTERS</span>
            </div>
            <form onSubmit={analyse}>
              <div className="request-label-row"><label htmlFor="project-request" id="request-heading">Paste the client&apos;s original request</label><span className="preserve-tag"><LockKeyhole size={12} /> Original wording preserved</span></div>
              <textarea id="project-request" className="request-textarea" placeholder={'Example: “Build a modern website for my clothing business quickly. It should have product pages and an admin panel...”'} value={requestText} onChange={(event) => handleRequestChange(event.target.value)} maxLength={10_000} spellCheck autoComplete="off" />
              <div className="input-bottom"><div className="sample-row"><span className="sample-label">TRY AN EXAMPLE</span>{SAMPLE_REQUESTS.map((sample) => <button key={sample.label} className="sample-chip" type="button" onClick={() => { handleRequestChange(sample.value); setResult(null); setError(""); }}>{sample.label}<ArrowUpRight size={12} /></button>)}</div><span className={`char-count ${characterCount > 9500 ? "char-warning" : ""}`}>{characterCount.toLocaleString("en-US")} / 10,000</span></div>
              <SecureIntakePanel findings={securityFindings} hasSource={requestText.trim().length > 0} allowSensitiveSubmit={allowSensitiveSubmit} onAllowSensitiveSubmitChange={setAllowSensitiveSubmit} onRedactAll={redactDetectedValues} />
              {requestText.length > 0 && requestText.trim().length < 12 && <p className="validation-hint" role="status">Enter at least 12 characters to analyse this request.</p>}
              <div className="submit-row"><div className="input-warning"><AlertCircle size={14} /><span>Avoid pasting passwords, API keys, payment details or other secrets.</span></div><div className="submit-actions">{loading && <button className="secondary-button cancel-button" type="button" onClick={cancelAnalysis}><X size={14} /> Cancel</button>}<button className="primary-button" type="submit" disabled={loading || requestText.trim().length < 12}>{loading ? <><LoaderCircle className="spin" size={17} /> Analysing request...</> : <><WandSparkles size={17} /> Analyse request <ArrowRight size={16} /></>}</button></div></div>
            </form>
            {error && <div className="alert alert-error" role="alert"><AlertCircle size={17} /><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={15} /></button></div>}
            {loading && <div className="progress-track" role="progressbar" aria-label="Analysis in progress" aria-valuemin={0} aria-valuemax={100}><span /></div>}
          </section>

          <div className="workflow-strip" id="workflow">
            <div className="workflow-heading"><span className="mini-label">THE BRIEFREADY METHOD</span><span className="workflow-caption">From one message to a scope you can defend</span></div>
            <div className="workflow-steps workflow-steps-four">
              <div className="workflow-step"><span className="workflow-icon"><FileText size={16} /></span><span><strong>01 · Analyse</strong><small>Extract what was said</small></span></div>
              <ArrowRight className="workflow-arrow" size={15} />
              <div className="workflow-step"><span className="workflow-icon"><ShieldCheck size={16} /></span><span><strong>02 · Verify</strong><small>Trace every claim</small></span></div>
              <ArrowRight className="workflow-arrow" size={15} />
              <div className="workflow-step"><span className="workflow-icon"><LockKeyhole size={16} /></span><span><strong>03 · Protect</strong><small>Preflight sensitive input</small></span></div>
              <ArrowRight className="workflow-arrow" size={15} />
              <div className="workflow-step"><span className="workflow-icon"><ClipboardCheck size={16} /></span><span><strong>04 · Clarify</strong><small>Map impact and ask next</small></span></div>
            </div>
          </div>

          {result && <section className="results-section" id="results" aria-labelledby="results-heading" aria-busy={loading}>
            <div className="results-heading-row">
              <div><div className="eyebrow result-eyebrow"><span className="eyebrow-line" /> YOUR PROJECT REVIEW</div><h2 id="results-heading">Your brief is taking shape<span>.</span></h2><p>Review the evidence and refine the draft before sharing anything with your client.</p></div>
              <div className="result-actions"><CopyControl label="all results" value={allResultsText} onCopied={setToast} /><button className="secondary-button" type="button" onClick={reset}><RotateCcw size={15} /> Start over</button></div>
            </div>
            <div className="mode-banner"><span className={result.mode === "ai" ? "mode-dot mode-ai" : "mode-dot mode-demo"} /><span><strong>{result.mode === "ai" ? "Groq AI analysis" : "Rule-based demo analysis"}</strong>{result.mode === "rules" ? " · No Groq API key is configured. Add GROQ_API_KEY on the server for contextual AI analysis." : " · Groq output passed schema and exact-source-evidence validation."}</span><span className="human-review"><ShieldCheck size={14} /> Human review required</span></div>
            {notice && <div className="notice-line" role="status" aria-live="polite">{notice}</div>}{result && result.originalRequest !== requestText && <div className="stale-result-banner" role="status"><AlertCircle size={15} /> The request text has changed since this review was generated. Reanalyse before using the results.</div>}
            <div className="stat-grid">
              <div className="stat-card"><span className="stat-icon confirmed-icon"><Check size={16} /></span><span><strong>{counts.confirmed}</strong><small>Confirmed</small></span><i className="stat-detail">Explicit in request</i></div>
              <div className="stat-card"><span className="stat-icon unclear-icon"><HelpCircle size={16} /></span><span><strong>{counts.unclear}</strong><small>Unclear</small></span><i className="stat-detail">Needs a decision</i></div>
              <div className="stat-card"><span className="stat-icon missing-icon"><AlertCircle size={16} /></span><span><strong>{counts.missing}</strong><small>Missing</small></span><i className="stat-detail">Not specified</i></div>
              <div className="stat-card"><span className="stat-icon deliverable-icon"><ListChecks size={16} /></span><span><strong>{result.checklist.confirmedDeliverables.length}</strong><small>Deliverables</small></span><i className="stat-detail">Confirmed outputs</i></div>
            </div>
            {result.integrity.conflicts.length > 0 && <div className="scope-conflict-alert" role="alert"><AlertTriangle size={18} /><div><strong>{result.integrity.conflicts.length} direct scope conflict{result.integrity.conflicts.length === 1 ? "" : "s"} need a client decision.</strong><p>BriefReady has preserved both directions instead of choosing one. Review the exact evidence before agreeing scope.</p></div><button type="button" onClick={() => setActiveTab("integrity")}>Review conflicts <ArrowRight size={14} /></button></div>}

            <div className="workspace-grid">
              <div className="workspace-main">
                <div className="tab-bar" role="tablist" aria-label="Project review sections">{TABS.map((tab, index) => { const Icon = tab.icon; return <button key={tab.id} id={`briefready-tab-${tab.id}`} role="tab" aria-controls="briefready-tab-panel" aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1} className={`tab-button ${activeTab === tab.id ? "active" : ""}`} type="button" onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}><Icon size={15} aria-hidden="true" /><span>{tab.label}</span>{tab.id === "questions" && <span className="tab-count">{getActiveDecisionQuestions(result.questions).length}</span>}{tab.id === "integrity" && result.integrity.conflicts.length > 0 && <span className="tab-count tab-count-alert">{result.integrity.conflicts.length}</span>}</button>; })}</div>

                <div id="briefready-tab-panel" className="tab-panel" role="tabpanel" aria-labelledby={`briefready-tab-${activeTab}`} tabIndex={0}>
                  {activeTab === "review" && <div className="review-panel">
                    <div className="panel-title-row"><div><span className="mini-label">EVIDENCE-BACKED EXTRACTION</span><h3>What the request tells us</h3></div><span className="small-count">{result.requirements.length} requirement items</span></div>
                    <div className="definition-note"><ShieldCheck size={16} /><p><strong>Evidence rule</strong> — Confirmed and Unclear items show exact phrases from the original request. Missing items are omissions, not assumed deliverables.</p></div>
                    {(["Confirmed", "Unclear"] as const).map((status) => {
                      const items = result.requirements.filter((item) => item.status === status);
                      return <div className="requirement-group" key={status}><div className="group-heading"><span className={statusClass(status)}>{status}</span><span>{items.length} {items.length === 1 ? "item" : "items"}</span></div>
                        {items.length ? items.map((item) => <RequirementCard key={item.id} item={item} onLocate={locateEvidence} />) : <div className="empty-card">No {status.toLowerCase()} items were extracted.</div>}
                      </div>;
                    })}
                    <div className="requirement-group"><div className="group-heading"><span className={statusClass("Missing")}>Missing</span><span>{counts.missing} decisions</span></div>
                      {result.missingDecisions.length ? result.missingDecisions.map((item) => <MissingDecisionCard key={item.id} item={item} onToggleNotApplicable={updateMissingApplicability} />) : <div className="empty-card">No missing decisions were identified.</div>}
                    </div>
                  </div>}

                  {activeTab === "integrity" && <ScopeIntegrityPanel integrity={result.integrity} onLocate={locateEvidence} />}

                  {activeTab === "readiness" && <BuildReadinessPanel
                    readiness={result.readiness}
                    onLocateSource={locateSourceRange}
                    onCopyQuestion={async (question) => {
                      try {
                        await navigator.clipboard.writeText(question);
                        setToast("Readiness question copied");
                      } catch {
                        setToast("Clipboard access is unavailable. Select the question and copy it manually.");
                      }
                    }}
                  />}

                  {activeTab === "brief" && <div className="brief-editor-panel"><div className="panel-title-row"><div><span className="mini-label">EDITABLE DOCUMENT</span><h3>Draft project brief</h3></div><CopyControl label="brief" value={makeBriefText(result.brief)} onCopied={setToast} /></div><div className="brief-notice"><AlertCircle size={15} /><span>Generated from confirmed details only. Items marked “To be confirmed” are not agreed scope.</span></div>
                    <div className="document-sheet"><div className="document-topline"><span>BRIEFREADY / PROJECT BRIEF</span><span>WORKING DRAFT</span></div><label className="document-label" htmlFor="brief-objective">PROJECT OBJECTIVE</label><textarea id="brief-objective" className="document-objective" rows={2} value={result.brief.projectObjective} onChange={(event) => updateBrief("projectObjective", event.target.value)} />
                      <TextListEditor title="Confirmed scope" items={result.brief.confirmedScope} onChange={(items) => updateBrief("confirmedScope", items)} />
                      <TextListEditor title="Design and experience" items={result.brief.designAndExperience} onChange={(items) => updateBrief("designAndExperience", items)} />
                      <TextListEditor title="Timeline and constraints" items={result.brief.timelineAndConstraints} onChange={(items) => updateBrief("timelineAndConstraints", items)} />
                      <TextListEditor title="Responsibilities" items={result.brief.responsibilities} onChange={(items) => updateBrief("responsibilities", items)} />
                      <TextListEditor title="Acceptance criteria" items={result.brief.acceptanceCriteria} onChange={(items) => updateBrief("acceptanceCriteria", items)} />
                      <TextListEditor title="Unresolved decisions" items={result.brief.unresolvedDecisions} onChange={(items) => updateBrief("unresolvedDecisions", items)} />
                      <div className="document-footnote">Review and approve this draft with the client before treating any item as agreed scope.</div>
                    </div>
                  </div>}

                  {activeTab === "checklist" && <div className="checklist-panel"><div className="panel-title-row"><div><span className="mini-label">SCOPE AND FOLLOW-UP</span><h3>Deliverables checklist</h3></div><CopyControl label="checklist" value={makeChecklistText(result.checklist)} onCopied={setToast} /></div><div className="checklist-explainer"><span className="check-explainer-icon"><CheckCheck size={16} /></span><p><strong>Two distinct lists.</strong> Confirmed deliverables describe explicitly requested work. Clarification tasks are open decisions and must not be treated as contracted deliverables.</p></div>
                    <div className="checklist-section"><div className="checklist-section-head"><h4>Confirmed deliverables</h4><span>{result.checklist.confirmedDeliverables.filter((item) => item.completed).length}/{result.checklist.confirmedDeliverables.length} complete</span></div>{result.checklist.confirmedDeliverables.length ? result.checklist.confirmedDeliverables.map((item) => <ChecklistItemRow key={item.id} item={item} label="confirmed deliverable" rows={1} onToggle={(completed) => updateChecklist("confirmedDeliverables", item.id, { completed })} onTextChange={(text) => updateChecklist("confirmedDeliverables", item.id, { text })} />) : <div className="empty-card">No confirmed deliverables were extracted. Review the request and add only what the client explicitly asked for.</div>}</div>
                    <div className="checklist-section clarification-section"><div className="checklist-section-head"><h4>Clarification tasks</h4><span>{result.checklist.clarificationTasks.filter((item) => !item.notApplicable && item.completed).length}/{result.checklist.clarificationTasks.filter((item) => !item.notApplicable).length} complete</span></div>{result.checklist.clarificationTasks.filter((item) => !item.notApplicable).length ? result.checklist.clarificationTasks.filter((item) => !item.notApplicable).map((item) => <ChecklistItemRow key={item.id} item={item} label="clarification task" rows={2} onToggle={(completed) => updateChecklist("clarificationTasks", item.id, { completed })} onTextChange={(text) => updateChecklist("clarificationTasks", item.id, { text })} />) : <div className="empty-card">No outstanding clarification tasks.</div>}</div>
                  </div>}

                  {activeTab === "verification" && <VerificationMatrixPanel matrix={result.verificationMatrix} onChange={updateVerification} onCopy={setToast} />}

                  {activeTab === "questions" && <div className="questions-panel"><div className="panel-title-row"><div><span className="mini-label">CLIENT CONVERSATION</span><h3>Questions to ask next</h3><p className="panel-subtitle">Prioritised by how strongly the answer may affect scope, cost, timing or delivery.</p></div><CopyControl label="questions" value={makeQuestionsText(result.questions)} onCopied={setToast} /></div>
                    {getActiveDecisionQuestions(result.questions).length > 0 ? <div className="question-list">{getActiveDecisionQuestions(result.questions).map((item, index) => <QuestionEditorCard key={item.id} item={item} index={index} onQuestionChange={(question) => updateQuestion(item.id, { question })} onPriorityChange={(priority) => updateQuestion(item.id, { priority })} />)}</div> : <div className="empty-card">No open client questions remain. Restore a not-applicable decision from the requirement review if needed.</div>}
                    <div className="question-footer"><MessageSquareText size={16} /><span>Questions are drafts. Edit them to match your client relationship before sending.</span></div>
                    <DecisionLedger questions={getActiveDecisionQuestions(result.questions)} onResponseChange={updateClientResponse} onReviewChange={updateClientResponseReview} />
                  </div>}
                  <div hidden={activeTab !== "scope-delta"}>
                    <ScopeDeltaPanel
                      baseline={result}
                      baselineIsStale={result.originalRequest !== requestText}
                      hidden={activeTab !== "scope-delta"}
                      onCopy={setToast}
                      onReportChange={setScopeDeltaText}
                    />
                  </div>
                </div>
                <div className="tab-panel-footer"><span><LockKeyhole size={13} /> Changes are held in this browser session only.</span><CopyControl label={activeTab === "review" ? "requirement review" : activeTab} value={activeCopy} compact onCopied={setToast} /></div>
              </div>

              <aside className="source-sidebar"><div className="source-card" id="source-panel"><div className="source-card-head"><div><span className="mini-label">ORIGINAL SOURCE</span><h3>Client&apos;s request</h3></div><span className="source-lock"><LockKeyhole size={13} /></span></div><p className="source-description">Read-only source text. This is the evidence the analysis is based on.</p><div className="source-text" role="region" aria-label="Original request with evidence highlights" tabIndex={0}>{renderSourceEvidence(result.originalRequest, result.requirements)}</div><div className="source-card-footer"><span>{result.originalRequest.length.toLocaleString("en-US")} characters</span><CopyControl label="original request" compact value={result.originalRequest} onCopied={setToast} /></div></div>
                <div className="principle-card"><div className="principle-card-icon"><ShieldCheck size={18} /></div><div><strong>Human judgement stays central</strong><p>BriefReady prepares a draft. You review, edit and decide what to confirm with the client.</p></div></div>
                <div className="quick-copy-card"><span className="mini-label">QUICK EXPORT</span>{QUICK_EXPORTS.map((item) => { const Icon = item.icon; return <button key={item.tab} type="button" onClick={() => jumpToTab(item.tab)}><Icon size={15} /> {item.label} <ArrowRight size={14} /></button>; })}</div>
              </aside>
            </div>
          </section>}

          {toast && <div className="toast" role="status"><CheckCircle2 size={16} /> {toast}<button aria-label="Dismiss notification" onClick={() => setToast("")}><X size={14} /></button></div>}
          <footer className="page-footer"><span>© 2026 BRIEFREADY · TEAM CODE ARMOUR</span><span>Evidence first. Clarity before commitment.</span><span className="footer-secure"><LockKeyhole size={12} /> No account required</span></footer>
        </section>
      </main>
    </div>
  );
}
