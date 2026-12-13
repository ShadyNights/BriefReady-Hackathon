"use client";

import { ClipboardCheck, AlertTriangle, CheckCircle2, CircleDot, FlaskConical, ShieldCheck } from "lucide-react";
import type { VerificationCase, VerificationMatrix } from "@/contracts/briefready";
import { CopyControl } from "@/components/ui/CopyControl";
import { serializeVerificationMatrix } from "@/lib/verification-matrix.mjs";

type VerificationMatrixPanelProps = {
  matrix: VerificationMatrix;
  onChange: (caseId: string, patch: Partial<VerificationCase>) => void;
  onCopy: (message: string) => void;
};

export function VerificationMatrixPanel({ matrix, onChange, onCopy }: VerificationMatrixPanelProps) {
  const { summary } = matrix;

  return (
    <section className="verification-panel" aria-labelledby="verification-heading">
      <div className="verification-header">
        <div>
          <span className="mini-label">ENGINEERING HANDOFF · PROPOSED CHECKS</span>
          <h3 id="verification-heading">Acceptance verification matrix</h3>
          <p>Turn confirmed requirements into reviewable verification drafts. Every case retains its source evidence; the team must define test data and agree measurable pass/fail criteria before execution.</p>
        </div>
        <div className="verification-brand"><FlaskConical size={17} /> Verification Studio</div>
      </div>

      <div className="verification-summary" aria-label="Verification matrix summary">
        <div><strong>{summary.total}</strong><span>Verification drafts</span></div>
        <div><strong>{summary.positive}</strong><span>Positive requirements</span></div>
        <div><strong>{summary.exclusions}</strong><span>Exclusion checks</span></div>
        <div><strong>{summary.needsReview}</strong><span>Need team review</span></div>
      </div>

      <div className="verification-principle">
        <ShieldCheck size={17} aria-hidden="true" />
        <p><strong>Source-first verification.</strong> Only confirmed, source-validated requirements are included. Unclear and conditional requirements are not promoted into test scope.</p>
      </div>

      {matrix.cases.length ? (
        <div className="verification-case-list">
          {matrix.cases.map((item, index) => (
            <article className={`verification-case ${item.reviewStatus === "reviewed" ? "is-reviewed" : ""}`} key={item.id}>
              <div className="verification-case-heading">
                <div className="verification-case-number">{String(index + 1).padStart(2, "0")}</div>
                <div className="verification-case-title">
                  <span className={`verification-priority verification-priority-${item.priority.toLowerCase()}`}>{item.priority} priority</span>
                  <h4>{item.title}</h4>
                  <span className="verification-case-meta">{item.type || (item.polarity === "negative" ? "Exclusion verification" : "Verification draft")} · {item.category}</span>
                </div>
                <span className={`verification-review-state ${item.reviewStatus}`}>
                  {item.reviewStatus === "reviewed" ? <CheckCircle2 size={14} /> : <CircleDot size={14} />}
                  {item.reviewStatus === "reviewed" ? "Reviewed by team" : "Draft"}
                </span>
              </div>

              <div className="verification-evidence">
                <span>ORIGINAL REQUIREMENT</span>
                <q>{item.evidence}</q>
                <small>Source characters {item.start}–{item.end}</small>
              </div>

              <div className="verification-fields">
                <label>
                  Suggested verification method
                  <textarea rows={2} maxLength={2_000} value={item.verificationMethod} onChange={(event) => onChange(item.id, { verificationMethod: event.target.value, reviewStatus: "draft" })} />
                </label>
                <label>
                  Expected observation
                  <textarea rows={2} maxLength={2_000} value={item.expectedObservation} onChange={(event) => onChange(item.id, { expectedObservation: event.target.value, reviewStatus: "draft" })} />
                </label>
                <label>
                  Acceptance criteria / pass basis
                  <textarea rows={2} maxLength={2_000} value={item.acceptanceCriteria} onChange={(event) => onChange(item.id, { acceptanceCriteria: event.target.value, reviewStatus: "draft" })} />
                </label>
                <label>
                  Test data and environment notes
                  <textarea rows={2} maxLength={2_000} value={item.testDataNotes} onChange={(event) => onChange(item.id, { testDataNotes: event.target.value, reviewStatus: "draft" })} />
                </label>
                <label className="verification-notes-field">
                  Team notes
                  <textarea rows={2} maxLength={2_000} placeholder="Add implementation notes, owner or test environment details..." value={item.notes} onChange={(event) => onChange(item.id, { notes: event.target.value, reviewStatus: "draft" })} />
                </label>
              </div>

              <div className="verification-case-footer">
                <span>{item.polarity === "negative" ? <><AlertTriangle size={14} /> Verify that this exclusion remains enforced.</> : <><ClipboardCheck size={14} /> Verify the stated outcome without adding unconfirmed scope.</>}</span>
                <button type="button" className={item.reviewStatus === "reviewed" ? "verification-review-button reviewed" : "verification-review-button"} onClick={() => onChange(item.id, { reviewStatus: item.reviewStatus === "reviewed" ? "draft" : "reviewed" })}>
                  {item.reviewStatus === "reviewed" ? "Reopen team review" : "Mark reviewed by team"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="verification-empty">
          <ClipboardCheck size={24} />
          <strong>No eligible confirmed requirements were found.</strong>
          <p>Analyse a request containing explicit deliverables, features or constraints. Unclear, conditional and unsupported statements are intentionally excluded.</p>
        </div>
      )}

      <div className="verification-footer">
        <p><AlertTriangle size={15} /> {matrix.disclaimer}</p>
        <CopyControl label="verification matrix" value={serializeVerificationMatrix(matrix)} onCopied={onCopy} />
      </div>
    </section>
  );
}
