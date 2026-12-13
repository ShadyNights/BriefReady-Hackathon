"use client";

import type { MissingDecision } from "@/contracts/briefready";

type MissingDecisionCardProps = {
  item: MissingDecision;
  onToggleNotApplicable: (id: string) => void;
};

export function MissingDecisionCard({ item, onToggleNotApplicable }: MissingDecisionCardProps) {
  return (
    <article className={`missing-card ${item.notApplicable ? "is-muted" : ""}`}>
      <div className="missing-card-head">
        <div><strong>{item.field}</strong><span className="category-label">{item.category}</span></div>
        <span className={`priority priority-${item.priority.toLowerCase()}`}>{item.priority} priority</span>
      </div>
      <p>{item.explanation}</p>
      <div className="missing-footer">
        <span>No source phrase — this information was not found.</span>
        <button className="text-action" type="button" onClick={() => onToggleNotApplicable(item.id)}>
          {item.notApplicable ? "Restore decision" : "Mark not applicable"}
        </button>
      </div>
    </article>
  );
}
