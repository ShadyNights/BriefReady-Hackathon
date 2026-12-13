"use client";

import { ArrowUpRight, Ban, GitBranch } from "lucide-react";
import type { Requirement } from "@/contracts/briefready";

type RequirementCardProps = {
  item: Requirement;
  onLocate: (id: string) => void;
};

export function RequirementCard({ item, onLocate }: RequirementCardProps) {
  return (
    <article className="requirement-card">
      <div className="requirement-card-top">
        <span className="category-label">{item.category}</span>
        <span className="requirement-tags">
          {item.polarity === "negative" && <span className="polarity-flag negative"><Ban size={11} aria-hidden="true" /> Excluded</span>}
          {item.polarity === "conditional" && <span className="polarity-flag conditional"><GitBranch size={11} aria-hidden="true" /> Conditional</span>}
          {item.isDeliverable && <span className="deliverable-flag">Deliverable</span>}
        </span>
      </div>
      <p className="requirement-statement">{item.statement}</p>
      <div className="evidence-box">
        <span className="evidence-label">SOURCE EVIDENCE</span>
        <p>“{item.evidence}”</p>
        <button className="evidence-jump" type="button" onClick={() => onLocate(item.id)}>
          <ArrowUpRight size={12} aria-hidden="true" /> Locate in original request
        </button>
      </div>
      <p className="requirement-rationale">{item.rationale}</p>
    </article>
  );
}
