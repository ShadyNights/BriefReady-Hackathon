"use client";

import { useMemo, useState } from "react";
import {
  Accessibility, Activity, ArrowUpRight, BrainCircuit, CheckCircle2, CircleDashed,
  ClipboardCopy, Database, Gauge, Layers3, LockKeyhole, Network, Server,
  ShieldAlert, ShieldCheck, SlidersHorizontal
} from "lucide-react";
import type { BuildReadiness, ReadinessDimension } from "@/contracts/briefready";

type BuildReadinessPanelProps = {
  readiness: BuildReadiness;
  onLocateSource: (start: number, end: number) => void;
  onCopyQuestion: (question: string) => void;
};

type Filter = "all" | "attention" | "addressed";

const ICONS: Record<string, typeof ShieldCheck> = {
  "architecture-platform": Layers3,
  "security-access": LockKeyhole,
  "data-privacy-lifecycle": Database,
  "integrations-dependencies": Network,
  "performance-scale": Gauge,
  "reliability-recovery": Activity,
  "deployment-operations": Server,
  "verification-acceptance": CheckCircle2,
  "accessibility-inclusive-ux": Accessibility,
  "ai-governance": BrainCircuit
};

function stateClass(state: ReadinessDimension["state"]) {
  if (state === "Addressed in request") return "readiness-state readiness-state-addressed";
  if (state === "Needs clarification") return "readiness-state readiness-state-clarify";
  if (state === "Not applicable") return "readiness-state readiness-state-na";
  return "readiness-state readiness-state-missing";
}

export function BuildReadinessPanel({ readiness, onLocateSource, onCopyQuestion }: BuildReadinessPanelProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const visibleDimensions = useMemo(() => readiness.dimensions.filter((item) => {
    if (filter === "attention") return item.state === "Needs clarification" || item.state === "Not mentioned";
    if (filter === "addressed") return item.state === "Addressed in request";
    return true;
  }), [filter, readiness.dimensions]);

  const summary = readiness.summary;
  return (
    <section className="readiness-panel" aria-labelledby="readiness-heading">
      <div className="readiness-panel-heading">
        <div>
          <span className="mini-label">ENGINEERING READINESS INTELLIGENCE</span>
          <h3 id="readiness-heading">Build Readiness Radar</h3>
          <p>Surfaces technical decisions that are stated, underspecified or absent from the source request. It does not invent an architecture or certify feasibility.</p>
        </div>
        <span className="readiness-brand"><Activity size={17} aria-hidden="true" /> Code Armour</span>
      </div>

      <div className="readiness-summary" aria-label="Build readiness summary">
        <article className="readiness-summary-card addressed"><CheckCircle2 size={17} /><strong>{summary.addressed}</strong><span>Addressed</span></article>
        <article className="readiness-summary-card clarify"><ShieldAlert size={17} /><strong>{summary.needsClarification}</strong><span>Clarify</span></article>
        <article className="readiness-summary-card missing"><CircleDashed size={17} /><strong>{summary.notMentioned}</strong><span>Not mentioned</span></article>
        <article className="readiness-summary-card na"><SlidersHorizontal size={17} /><strong>{summary.notApplicable}</strong><span>Not applicable</span></article>
      </div>

      <div className="readiness-open-alert" role="status">
        <ShieldCheck size={17} aria-hidden="true" />
        <div><strong>{summary.highPriorityOpen} high-priority technical areas remain open.</strong><p>These are clarification prompts, not automatic defects or mandatory project requirements.</p></div>
      </div>

      <div className="readiness-toolbar">
        <div><span className="mini-label">TECHNICAL REVIEW DIMENSIONS</span><span className="readiness-visible-count">{visibleDimensions.length} of {readiness.dimensions.length} shown</span></div>
        <div className="readiness-filter" role="group" aria-label="Filter readiness dimensions">
          <button type="button" className={filter === "all" ? "active" : ""} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
          <button type="button" className={filter === "attention" ? "active" : ""} aria-pressed={filter === "attention"} onClick={() => setFilter("attention")}>Needs attention</button>
          <button type="button" className={filter === "addressed" ? "active" : ""} aria-pressed={filter === "addressed"} onClick={() => setFilter("addressed")}>Addressed</button>
        </div>
      </div>

      <div className="readiness-dimension-list">
        {visibleDimensions.map((dimension) => {
          const Icon = ICONS[dimension.id] || Layers3;
          return (
            <article className={`readiness-dimension readiness-dimension-${dimension.state.toLowerCase().replaceAll(" ", "-")}`} key={dimension.id}>
              <div className="readiness-dimension-top">
                <span className="readiness-dimension-icon"><Icon size={17} aria-hidden="true" /></span>
                <div className="readiness-dimension-title"><strong>{dimension.label}</strong><span className={`priority priority-${dimension.priority.toLowerCase()}`}>{dimension.priority} priority</span></div>
                <span className={stateClass(dimension.state)}>{dimension.state}</span>
              </div>
              <p className="readiness-explanation">{dimension.explanation}</p>
              {dimension.evidence.length > 0 && <div className="readiness-evidence-list">
                {dimension.evidence.map((evidence, index) => <div className="readiness-evidence" key={`${dimension.id}-${evidence.start}-${index}`}>
                  <div><span className="evidence-label">SOURCE EVIDENCE</span><q>{evidence.quote}</q></div>
                  <button type="button" className="evidence-jump" onClick={() => onLocateSource(evidence.start, evidence.end)}><ArrowUpRight size={12} /> Locate</button>
                </div>)}
              </div>}
              {dimension.state !== "Addressed in request" && dimension.state !== "Not applicable" && <div className="readiness-question">
                <div><span className="evidence-label">SUGGESTED CLIENT QUESTION</span><p>{dimension.question}</p></div>
                <button type="button" className="readiness-copy-question" aria-label={`Copy question about ${dimension.label}`} onClick={() => onCopyQuestion(dimension.question)}><ClipboardCopy size={14} /> Copy</button>
              </div>}
            </article>
          );
        })}
        {!visibleDimensions.length && <div className="empty-card">No dimensions match this filter.</div>}
      </div>

      <p className="readiness-disclaimer"><ShieldAlert size={14} aria-hidden="true" /> {readiness.disclaimer}</p>
    </section>
  );
}
