"use client";

import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, CircleDashed, Compass, GitBranch, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ScopeIntegrity } from "@/contracts/briefready";

type ScopeIntegrityPanelProps = { integrity: ScopeIntegrity; onLocate: (requirementId: string) => void };

function coverageClass(state: string) {
  if (state === "Addressed in request") return "integrity-state integrity-state-addressed";
  if (state === "Needs clarification") return "integrity-state integrity-state-review";
  return "integrity-state integrity-state-unmentioned";
}

function priorityClass(level: string) { return `priority priority-${level.toLowerCase()}`; }

export function ScopeIntegrityPanel({ integrity, onLocate }: ScopeIntegrityPanelProps) {
  const { summary } = integrity;
  return (
    <section className="integrity-panel" aria-labelledby="integrity-heading">
      <div className="panel-title-row">
        <div><span className="mini-label">SCOPE ASSURANCE ENGINE</span><h3 id="integrity-heading">Scope integrity center</h3><p className="panel-subtitle">A deterministic review of contradictions, open decisions and requirement coverage.</p></div>
        <span className="integrity-mark"><ShieldCheck size={20} aria-hidden="true" /> ScopeGuard</span>
      </div>
      <div className="integrity-summary-grid" aria-label="Scope integrity summary">
        <article className="integrity-summary-card integrity-summary-danger"><span className="integrity-summary-icon"><ShieldAlert size={17} /></span><strong>{summary.conflicts}</strong><span>Direct conflicts</span><small>Opposing instructions found</small></article>
        <article className="integrity-summary-card integrity-summary-high"><span className="integrity-summary-icon"><Activity size={17} /></span><strong>{summary.highImpactOpen}</strong><span>High-impact decisions</span><small>Open items with broad effect</small></article>
        <article className="integrity-summary-card integrity-summary-good"><span className="integrity-summary-icon"><CheckCircle2 size={17} /></span><strong>{summary.dimensionsAddressed}</strong><span>Dimensions addressed</span><small>Some source detail is present</small></article>
        <article className="integrity-summary-card integrity-summary-open"><span className="integrity-summary-icon"><CircleDashed size={17} /></span><strong>{summary.dimensionsNeedClarification + summary.dimensionsNotMentioned}</strong><span>Dimensions to review</span><small>Unresolved or not mentioned</small></article>
      </div>
      <section className="integrity-section" aria-labelledby="conflicts-title">
        <div className="integrity-section-heading"><div className="integrity-section-icon danger"><AlertTriangle size={17} /></div><div><h4 id="conflicts-title">Contradiction detector</h4><p>Opposing instructions are surfaced, never silently resolved.</p></div><span className="integrity-count">{integrity.conflicts.length}</span></div>
        {integrity.conflicts.length ? <div className="integrity-conflict-list">{integrity.conflicts.map((conflict) => <article className="integrity-conflict-card" key={conflict.id}>
          <div className="integrity-card-heading"><strong>{conflict.title}</strong><span className={priorityClass(conflict.severity)}>{conflict.severity} severity</span></div><p>{conflict.explanation}</p>
          <div className="integrity-evidence-pair">{conflict.evidence.map((evidence, index) => <div className="integrity-evidence" key={`${evidence.requirementId}-${index}`}>
            <span className={evidence.polarity === "negative" ? "polarity-flag negative" : "polarity-flag positive"}>{evidence.polarity === "negative" ? "Excluded direction" : "Included direction"}</span><q>{evidence.quote}</q><button type="button" className="evidence-jump" onClick={() => onLocate(evidence.requirementId)}><ArrowUpRight size={12} /> Locate source</button>
          </div>)}</div><div className="integrity-resolution"><strong>Client decision required</strong><p>{conflict.question}</p></div>
        </article>)}</div> : <div className="integrity-empty"><ShieldCheck size={19} /><div><strong>No direct inclusion/exclusion conflict detected.</strong><p>This does not prove the request is contradiction-free. Review the complete source and resolve all unclear items.</p></div></div>}
      </section>
      <section className="integrity-section" aria-labelledby="coverage-title">
        <div className="integrity-section-heading"><div className="integrity-section-icon"><Compass size={17} /></div><div><h4 id="coverage-title">Requirement coverage map</h4><p>Shows which project dimensions have source evidence and which remain open.</p></div></div>
        <div className="coverage-list">{integrity.coverage.map((dimension) => <article className="coverage-row" key={dimension.id}>
          <div className="coverage-row-main"><div><strong>{dimension.label}</strong><p>{dimension.explanation}</p></div><span className={coverageClass(dimension.state)}>{dimension.state}</span></div>
          <div className="coverage-row-meta"><span>{dimension.linkedRequirementIds.length} source item{dimension.linkedRequirementIds.length === 1 ? "" : "s"}</span><span>{dimension.linkedDecisionIds.length} open decision{dimension.linkedDecisionIds.length === 1 ? "" : "s"}</span><span className="coverage-impacts">{dimension.impactAreas.slice(0, 2).join(" · ")}</span></div>
          {dimension.linkedRequirementIds.length > 0 && <div className="coverage-evidence-links">{dimension.linkedRequirementIds.map((id) => <button key={id} type="button" onClick={() => onLocate(id)}>View evidence <ArrowUpRight size={11} /></button>)}</div>}
        </article>)}</div>
      </section>
      <section className="integrity-section" aria-labelledby="impact-title">
        <div className="integrity-section-heading"><div className="integrity-section-icon"><GitBranch size={17} /></div><div><h4 id="impact-title">Decision impact map</h4><p>Highlights the workstreams an unresolved decision may affect.</p></div></div>
        {integrity.impacts.length ? <div className="impact-list">{integrity.impacts.map((impact) => <article className="impact-row" key={impact.id}>
          <div className="impact-row-top"><strong>{impact.title}</strong><span className={priorityClass(impact.level)}>{impact.level} priority</span></div><div className="impact-tags">{impact.impactAreas.map((area) => <span key={area}>{area}</span>)}</div><p>{impact.explanation}</p>
        </article>)}</div> : <div className="integrity-empty"><CheckCircle2 size={18} /><div><strong>No open decision impact items.</strong><p>Review the analysis and decide whether any additional clarification is needed.</p></div></div>}
      </section>
      <div className="integrity-disclaimer"><ShieldCheck size={15} /><p><strong>How to read this:</strong> ScopeGuard uses transparent category and polarity rules. Coverage labels are a review aid, not a completeness certification. Impact areas are not estimates of money, effort or delivery time. Findings still require human review.</p></div>
    </section>
  );
}
