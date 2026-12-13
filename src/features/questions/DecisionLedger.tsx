"use client";

import { Check, CircleDashed, ClipboardList, MessageSquareText, RotateCcw } from "lucide-react";
import type { Question } from "@/contracts/briefready";
import { summarizeDecisionLedger } from "@/lib/decision-ledger.mjs";

type DecisionLedgerProps = {
  questions: Question[];
  onResponseChange: (id: string, response: string) => void;
  onReviewChange: (id: string, reviewed: boolean) => void;
};

function statusLabel(question: Question) {
  if (question.responseStatus === "reviewed" && question.clientResponse?.trim()) return "Reviewed by you";
  if (question.clientResponse?.trim()) return "Response captured · review needed";
  return "Awaiting client response";
}

export function DecisionLedger({ questions, onResponseChange, onReviewChange }: DecisionLedgerProps) {
  const summary = summarizeDecisionLedger(questions);
  return (
    <section className="decision-ledger" aria-labelledby="decision-ledger-title">
      <div className="decision-ledger-heading">
        <div className="decision-ledger-heading-icon"><ClipboardList size={18} aria-hidden="true" /></div>
        <div>
          <span className="mini-label">HUMAN-VERIFIED DECISION TRACKING</span>
          <h3 id="decision-ledger-title">Client decision ledger</h3>
          <p>Record answers you receive outside BriefReady. A response is not treated as reviewed until you confirm it.</p>
        </div>
      </div>
      <div className="decision-ledger-summary" aria-label="Decision ledger summary">
        <div><strong>{summary.awaiting}</strong><span>Awaiting answer</span></div>
        <div><strong>{summary.received}</strong><span>Review required</span></div>
        <div><strong>{summary.reviewed}</strong><span>Reviewed by you</span></div>
      </div>
      <div className="decision-ledger-list">
        {!questions.length && <div className="decision-ledger-empty"><Check size={17} /><span>There are no active clarification questions to track. Restore a not-applicable decision from the requirement review if it becomes relevant again.</span></div>}
        {questions.map((question, index) => {
          const hasResponse = Boolean(question.clientResponse?.trim());
          const reviewed = question.responseStatus === "reviewed" && hasResponse;
          return (
            <article className={`decision-ledger-item ${reviewed ? "decision-ledger-item-reviewed" : ""}`} key={question.id}>
              <div className="decision-ledger-item-heading">
                <span className="decision-ledger-number">D{String(index + 1).padStart(2, "0")}</span>
                <p>{question.question}</p>
                <span className={`decision-ledger-status ${reviewed ? "reviewed" : hasResponse ? "received" : "awaiting"}`}>
                  {reviewed ? <Check size={12} /> : hasResponse ? <MessageSquareText size={12} /> : <CircleDashed size={12} />}
                  {statusLabel(question)}
                </span>
              </div>
              <label className="decision-ledger-label" htmlFor={`client-response-${question.id}`}>Client response / clarification note</label>
              <textarea
                id={`client-response-${question.id}`}
                aria-label={`Record client response for question ${index + 1}`}
                rows={2}
                value={question.clientResponse || ""}
                placeholder="Paste or record the answer you received from the client..."
                onChange={(event) => onResponseChange(question.id, event.target.value)}
              />
              <div className="decision-ledger-actions">
                <span>{hasResponse ? `${question.clientResponse?.length.toLocaleString("en-US")} characters recorded` : "No response recorded"}</span>
                {reviewed ? (
                  <button type="button" className="decision-ledger-review-button secondary" onClick={() => onReviewChange(question.id, false)}><RotateCcw size={13} /> Reopen review</button>
                ) : (
                  <button type="button" className="decision-ledger-review-button" disabled={!hasResponse} onClick={() => onReviewChange(question.id, true)}><Check size={13} /> Mark response reviewed</button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="decision-ledger-disclaimer">Session-only notes. BriefReady does not contact the client, verify their identity, or automatically change confirmed scope. Review the answer and update the project brief yourself.</p>
    </section>
  );
}
