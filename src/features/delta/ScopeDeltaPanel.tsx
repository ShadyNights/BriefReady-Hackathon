"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, CheckCheck, GitCompareArrows,
  LoaderCircle, LockKeyhole, PlusCircle, RefreshCw, ShieldAlert, ShieldCheck,
  TextSearch, X
} from "lucide-react";
import type { AnalysisResult, ScopeDeltaEntry, ScopeDeltaReport } from "@/contracts/briefready";
import { CopyControl } from "@/components/ui/CopyControl";
import { SecureIntakePanel } from "@/features/security/SecureIntakePanel";
import { compareScopeSnapshots, serializeScopeDelta } from "@/lib/scope-delta.mjs";
import { redactSensitiveInput, scanSensitiveInput } from "@/lib/intake-security.mjs";

type ScopeDeltaPanelProps = {
  baseline: AnalysisResult;
  baselineIsStale: boolean;
  hidden?: boolean;
  onCopy: (message: string) => void;
  onReportChange: (value: string) => void;
};

const STATUS_META: Record<ScopeDeltaEntry["status"], { title: string; icon: typeof CheckCheck; className: string }> = {
  conflict: { title: "Explicit direction conflicts", icon: AlertTriangle, className: "delta-status-conflict" },
  changed: { title: "Potential changes", icon: RefreshCw, className: "delta-status-changed" },
  added: { title: "Items appearing only in update", icon: PlusCircle, className: "delta-status-added" },
  "not-restated": { title: "Not restated — not proof of removal", icon: ArrowDownLeft, className: "delta-status-omitted" },
  retained: { title: "Restated requirements", icon: CheckCheck, className: "delta-status-retained" }
};

export function ScopeDeltaPanel(props: ScopeDeltaPanelProps) {
  const baselineKey = `${props.baseline.generatedAt}:${props.baselineIsStale}`;
  return <ScopeDeltaPanelInstance key={baselineKey} {...props} />;
}

function ScopeDeltaPanelInstance({ baseline, baselineIsStale, hidden = false, onCopy, onReportChange }: ScopeDeltaPanelProps) {
  const [revisionText, setRevisionText] = useState("");
  const [report, setReport] = useState<ScopeDeltaReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<"ai" | "rules" | "">("");
  const [allowSensitiveSubmit, setAllowSensitiveSubmit] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestVersionRef = useRef(0);
  const findings = useMemo(() => scanSensitiveInput(revisionText), [revisionText]);
  const reportText = useMemo(() => serializeScopeDelta(report), [report]);

  useEffect(() => () => {
    requestVersionRef.current += 1;
    abortRef.current?.abort();
  }, []);

  function updateRevision(value: string) {
    requestVersionRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setRevisionText(value);
    setReport(null);
    setMode("");
    setError("");
    setNotice("");
    setAllowSensitiveSubmit(false);
    onReportChange("");
  }

  function redactFindings() {
    const redacted = redactSensitiveInput(revisionText, findings.map((item) => item.id));
    if (!redacted.redactedCount) return;
    updateRevision(redacted.text);
    setNotice(`${redacted.redactedCount} detected value${redacted.redactedCount === 1 ? " was" : "s were"} redacted locally. Review the revised text before comparison.`);
    onCopy("Sensitive values were redacted locally.");
  }

  async function compare() {
    setError("");
    if (baselineIsStale) {
      setError("The original request has changed since this baseline was analysed. Reanalyse the original request before comparing a client update.");
      return;
    }
    setNotice("");
    if (revisionText.trim().length < 12) {
      setError("Paste a meaningful client update of at least 12 characters.");
      return;
    }
    if (revisionText.length > 10_000) {
      setError("The update exceeds the 10,000-character limit.");
      return;
    }
    if (findings.length && !allowSensitiveSubmit) {
      setError("Review the Secure Intake Check. Redact flagged values or explicitly acknowledge submission of the unchanged text.");
      return;
    }

    requestVersionRef.current += 1;
    const requestVersion = requestVersionRef.current;
    const submittedRevision = revisionText;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ request: submittedRevision }),
        signal: controller.signal
      });
      let payload: { error?: string; result?: AnalysisResult; notice?: string };
      try {
        payload = await response.json() as typeof payload;
      } catch {
        throw new Error("The analysis service returned an unreadable response. Retry the comparison.");
      }
      if (!response.ok) throw new Error(payload.error || "The revised request could not be analysed.");
      if (!payload.result) throw new Error("The revised analysis was incomplete. No comparison was applied.");
      if (requestVersion !== requestVersionRef.current || revisionText !== submittedRevision) return;
      const nextReport = compareScopeSnapshots(baseline, payload.result);
      setReport(nextReport);
      setMode(payload.result.mode);
      onReportChange(serializeScopeDelta(nextReport));
      setNotice(payload.notice || "Comparison complete. Review every proposed change before updating scope.");
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      if (requestVersion === requestVersionRef.current) setError(caught instanceof Error ? caught.message : "The comparison failed. Please retry.");
    } finally {
      if (abortRef.current === controller && requestVersion === requestVersionRef.current) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  }

  return (
    <section className="scope-delta-panel" aria-labelledby="scope-delta-heading" hidden={hidden}>
      <div className="scope-delta-header">
        <div>
          <span className="mini-label">CHANGE CONTROL · SCOPE DRIFT SENTINEL</span>
          <h3 id="scope-delta-heading">Compare a client update</h3>
          <p>Analyse a later message against the current source-backed baseline. Detect additions, wording changes and explicit reversals without silently rewriting agreed scope.</p>
        </div>
        <span className="scope-delta-brand"><GitCompareArrows size={18} /> Scope Delta</span>
      </div>

      {baselineIsStale && <div className="alert alert-error" role="alert"><AlertTriangle size={16} /> This baseline is stale. Reanalyse the edited original request before comparing any follow-up.</div>}

      <div className="scope-delta-baseline">
        <div className="scope-delta-baseline-icon"><LockKeyhole size={17} /></div>
        <div><strong>Baseline is read-only</strong><p>{baseline.requirements.length} validated requirement items · {baseline.originalRequest.length.toLocaleString("en-US")} source characters</p></div>
        <span className="scope-delta-baseline-tag">Original analysis</span>
      </div>

      <div className="scope-delta-input-card">
        <div className="scope-delta-input-head"><div><span className="mini-label">02 · FOLLOW-UP REQUEST</span><h4>Paste the client&apos;s revised message</h4></div><span className="scope-delta-limit">UP TO 10,000 CHARACTERS</span></div>
        <label className="sr-only" htmlFor="scope-delta-revision">Client&apos;s updated request</label>
        <textarea
          id="scope-delta-revision"
          value={revisionText}
          onChange={(event) => updateRevision(event.target.value)}
          maxLength={10_000}
          rows={6}
          placeholder={'Example: “Keep the product pages, but remove the admin panel. Add customer login and online payments. The launch date is now 20 January 2027.”'}
          spellCheck
          autoComplete="off"
        />
        <div className="scope-delta-input-footer"><span>{revisionText.length.toLocaleString("en-US")} / 10,000 characters</span><span>Original baseline is never overwritten</span></div>
        <SecureIntakePanel
          findings={findings}
          hasSource={revisionText.trim().length > 0}
          allowSensitiveSubmit={allowSensitiveSubmit}
          onAllowSensitiveSubmitChange={setAllowSensitiveSubmit}
          onRedactAll={redactFindings}
        />
        <div className="scope-delta-actions">
          <p><ShieldCheck size={14} /> The revised message goes through the same server-side validation and Groq analysis path.</p>
          <div>
            {loading && <button type="button" className="secondary-button" onClick={() => { requestVersionRef.current += 1; abortRef.current?.abort(); abortRef.current = null; setLoading(false); setNotice("Comparison cancelled. The baseline remains unchanged."); }}><X size={14} /> Cancel</button>}
            <button type="button" className="primary-button" disabled={loading || baselineIsStale || revisionText.trim().length < 12} onClick={compare}>
              {loading ? <><LoaderCircle size={16} className="spin" /> Comparing...</> : <><GitCompareArrows size={16} /> Compare scope changes <ArrowUpRight size={15} /></>}
            </button>
          </div>
        </div>
        {error && <div className="alert alert-error" role="alert"><AlertTriangle size={16} />{error}<button type="button" aria-label="Dismiss comparison error" onClick={() => setError("")}><X size={14} /></button></div>}
        {notice && <p className="scope-delta-notice" role="status">{notice}</p>}
      </div>

      {report && <div className="scope-delta-results" aria-live="polite">
        <div className="scope-delta-results-head"><div><span className="mini-label">COMPARISON REPORT</span><h4>What changed between the two requests?</h4><p>Updated request analysed using {mode === "ai" ? "Groq AI with validated source evidence" : "the local rule-based demonstration analyser"}.</p></div><CopyControl label="scope change report" value={reportText} onCopied={onCopy} /></div>
        <div className="scope-delta-summary" aria-label="Scope change summary">
          <div className="scope-delta-stat retained"><strong>{report.summary.retained}</strong><span>Restated</span></div>
          <div className="scope-delta-stat changed"><strong>{report.summary.changed}</strong><span>Potential changes</span></div>
          <div className="scope-delta-stat conflict"><strong>{report.summary.conflicts}</strong><span>Conflicts</span></div>
          <div className="scope-delta-stat added"><strong>{report.summary.added}</strong><span>Appears in update</span></div>
          <div className="scope-delta-stat omitted"><strong>{report.summary.notRestated}</strong><span>Not restated</span></div>
        </div>
        {(["conflict", "changed", "added", "not-restated", "retained"] as const).map((status) => {
          const items = report.entries.filter((entry) => entry.status === status);
          if (!items.length) return null;
          const meta = STATUS_META[status];
          const Icon = meta.icon;
          return <section className={`scope-delta-group ${meta.className}`} key={status}>
            <div className="scope-delta-group-title"><span><Icon size={16} /> {meta.title}</span><strong>{items.length}</strong></div>
            <div className="scope-delta-entry-list">{items.map((entry) => <article className="scope-delta-entry" key={entry.id}>
              <div className="scope-delta-entry-heading"><strong>{entry.statement}</strong><span>{entry.category}</span></div>
              <p>{entry.rationale}</p>
              <div className="scope-delta-evidence-grid">
                {entry.baselineEvidence && <div className="scope-delta-evidence"><span>BASELINE SOURCE</span><q>{entry.baselineEvidence.quote}</q><small>{entry.baselineEvidence.polarity} · {entry.baselineEvidence.status}</small></div>}
                {entry.revisedEvidence && <div className="scope-delta-evidence revised"><span>UPDATED SOURCE</span><q>{entry.revisedEvidence.quote}</q><small>{entry.revisedEvidence.polarity} · {entry.revisedEvidence.status}</small></div>}
              </div>
              {entry.heuristicScore !== null && <small className="scope-delta-match-note">Text-overlap heuristic: {entry.heuristicScore}% · Not a model confidence score.</small>}
            </article>)}</div>
          </section>;
        })}
        {report.entries.length === 0 && <div className="empty-card">No source-backed requirements were available to compare. Review both analyses and try a more specific update.</div>}
        <div className="scope-delta-disclaimer"><ShieldAlert size={16} /><p>{report.disclaimer}</p></div>
      </div>}

      <div className="scope-delta-principle"><TextSearch size={16} /><p><strong>Change control, not automatic approval.</strong> A revised message is a new evidence snapshot. BriefReady never edits the baseline brief, marks a change as accepted, or treats an omitted item as withdrawn.</p></div>
    </section>
  );
}
