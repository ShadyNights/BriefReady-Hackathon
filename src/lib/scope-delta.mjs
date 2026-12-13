/**
 * Scope Drift Sentinel — deterministic comparison of two validated analyses.
 *
 * Important semantics:
 * - An item absent from a follow-up is "not restated", never "removed".
 * - A likely match is a heuristic and must be reviewed by a person.
 * - Evidence is carried from the two validated source snapshots; no quote is generated.
 * - This module never mutates the baseline or the approved brief.
 */

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "for", "to", "of", "in", "on", "at", "by", "from",
  "with", "without", "into", "over", "under", "is", "are", "be", "been", "being", "it", "its",
  "this", "that", "these", "those", "we", "our", "i", "my", "you", "your", "they", "their",
  "will", "would", "could", "should", "must", "may", "can", "need", "needs", "needed", "want",
  "wants", "wanted", "include", "includes", "including", "provide", "provides", "provided", "build",
  "built", "create", "develop", "developed", "make", "made", "have", "has", "had", "there", "become"
]);

const CATEGORY_GROUPS = Object.freeze({
  "Project objective": "objective",
  Deliverable: "scope",
  Feature: "scope",
  Design: "experience",
  Responsibility: "responsibility",
  Acceptance: "acceptance",
  Timeline: "timeline",
  Constraint: "constraint",
  Other: "other"
});

function tokens(value) {
  return new Set(
    String(value || "")
      .normalize("NFKC")
      .toLocaleLowerCase("en-US")
      .replace(/shopify\.js/gu, "shopify")
      .match(/[\p{L}\p{N}]+/gu)
      ?.map((word) => {
        if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
        if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
        return word;
      })
      .filter((word) => word.length > 1 && !STOP_WORDS.has(word)) || []
  );
}

function evidenceIsValid(source, item) {
  const validStatus = item?.status === "Confirmed" || item?.status === "Unclear";
  const validPolarity = item?.polarity === undefined || ["positive", "negative", "conditional"].includes(item.polarity);
  return Boolean(
    item && typeof item.id === "string" && item.id.trim().length > 0 &&
    validStatus && validPolarity &&
    typeof item.category === "string" && item.category.trim().length > 0 &&
    typeof item.statement === "string" && item.statement.trim().length > 0 &&
    typeof item.evidence === "string" && item.evidence.length > 0 &&
    Number.isInteger(item.start) && Number.isInteger(item.end) &&
    item.start >= 0 && item.end > item.start && item.end <= source.length &&
    source.slice(item.start, item.end) === item.evidence
  );
}

function polarityOf(item) {
  return ["positive", "negative", "conditional"].includes(item?.polarity) ? item.polarity : "positive";
}

function similarity(left, right) {
  const leftTokens = tokens(left.statement || left.evidence);
  const rightTokens = tokens(right.statement || right.evidence);
  if (!leftTokens.size || !rightTokens.size) return { score: 0, shared: 0, exact: false };

  const shared = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  const overlap = shared / Math.min(leftTokens.size, rightTokens.size);
  const jaccard = shared / union;
  const exact = leftTokens.size === rightTokens.size && shared === leftTokens.size;
  const leftGroup = CATEGORY_GROUPS[left.category] || left.category;
  const rightGroup = CATEGORY_GROUPS[right.category] || right.category;
  const categoryBonus = leftGroup === rightGroup ? 0.08 : 0;

  return {
    score: Math.min(1, (overlap * 0.62) + (jaccard * 0.30) + categoryBonus),
    overlap,
    jaccard,
    shared,
    exact
  };
}

function removeNestedDuplicateEvidence(items) {
  const ordered = [...items].sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const accepted = [];
  for (const candidate of ordered) {
    const candidateTokens = tokens(candidate.statement || candidate.evidence);
    const duplicateIndex = accepted.findIndex((existing) => {
      const overlaps = candidate.start < existing.end && candidate.end > existing.start;
      if (!overlaps) return false;
      if (polarityOf(candidate) !== polarityOf(existing)) return false;
      const candidateGroup = CATEGORY_GROUPS[candidate.category] || candidate.category;
      const existingGroup = CATEGORY_GROUPS[existing.category] || existing.category;
      if (candidateGroup !== existingGroup) return false;
      const existingTokens = tokens(existing.statement || existing.evidence);
      const smaller = candidateTokens.size <= existingTokens.size ? candidateTokens : existingTokens;
      const larger = candidateTokens.size <= existingTokens.size ? existingTokens : candidateTokens;
      return smaller.size > 0 && [...smaller].every((token) => larger.has(token));
    });
    if (duplicateIndex >= 0) {
      const existing = accepted[duplicateIndex];
      if (candidate.start <= existing.start && candidate.end >= existing.end) accepted[duplicateIndex] = candidate;
      continue;
    }
    accepted.push(candidate);
  }
  return accepted;
}

function sourceEvidence(item) {
  return {
    requirementId: item.id,
    quote: item.evidence,
    start: item.start,
    end: item.end,
    status: item.status,
    polarity: polarityOf(item),
    category: item.category
  };
}

function classifyPair(baseline, revised, match) {
  const baselinePolarity = polarityOf(baseline);
  const revisedPolarity = polarityOf(revised);
  if ((baselinePolarity === "positive" && revisedPolarity === "negative") ||
      (baselinePolarity === "negative" && revisedPolarity === "positive")) {
    return {
      status: "conflict",
      label: "Explicit direction reversal",
      rationale: "The update contains a source-backed direction that opposes the earlier requirement. Keep both versions visible and obtain an explicit decision; the update has not been approved automatically."
    };
  }

  if (baselinePolarity !== revisedPolarity) {
    return {
      status: "changed",
      label: "Requirement condition changed",
      rationale: "The wording retains a related topic but changes its polarity or condition. Review whether the requirement is now included, excluded or conditional."
    };
  }

  if (match.exact || (match.overlap >= 0.9 && match.jaccard >= 0.78)) {
    return {
      status: "retained",
      label: "Restated in update",
      rationale: "The revised request contains a closely matching source-backed requirement with the same polarity. This is a textual match, not proof of client approval."
    };
  }

  return {
    status: "changed",
    label: "Potential requirement change",
    rationale: "The revised request uses related wording but differs from the earlier statement. This is a heuristic match and requires human review before changing scope."
  };
}

/**
 * @param {{ originalRequest: string, requirements: Array<object> }} baseline
 * @param {{ originalRequest: string, requirements: Array<object> }} revised
 */
export function compareScopeSnapshots(baseline, revised) {
  const baselineSource = typeof baseline?.originalRequest === "string" ? baseline.originalRequest : "";
  const revisedSource = typeof revised?.originalRequest === "string" ? revised.originalRequest : "";
  if (!baselineSource.trim()) throw new TypeError("A non-empty baseline request is required.");
  if (!revisedSource.trim()) throw new TypeError("A non-empty revised request is required.");

  const baselineItems = removeNestedDuplicateEvidence((Array.isArray(baseline.requirements) ? baseline.requirements : [])
    .filter((item) => evidenceIsValid(baselineSource, item)));
  const revisedItems = removeNestedDuplicateEvidence((Array.isArray(revised.requirements) ? revised.requirements : [])
    .filter((item) => evidenceIsValid(revisedSource, item)));

  const candidates = [];
  for (let leftIndex = 0; leftIndex < baselineItems.length; leftIndex += 1) {
    for (let rightIndex = 0; rightIndex < revisedItems.length; rightIndex += 1) {
      const match = similarity(baselineItems[leftIndex], revisedItems[rightIndex]);
      const polarityChanged = polarityOf(baselineItems[leftIndex]) !== polarityOf(revisedItems[rightIndex]);
      const categoryCompatible = (CATEGORY_GROUPS[baselineItems[leftIndex].category] || baselineItems[leftIndex].category) ===
        (CATEGORY_GROUPS[revisedItems[rightIndex].category] || revisedItems[rightIndex].category);
      const minimumShared = match.shared >= 2 || (match.shared === 1 && categoryCompatible);
      const threshold = polarityChanged ? 0.34 : 0.42;
      if (minimumShared && match.score >= threshold) candidates.push({ leftIndex, rightIndex, ...match });
    }
  }

  // Greedy one-to-one matching makes repeated requirements distinct and deterministic.
  candidates.sort((a, b) => b.score - a.score || a.leftIndex - b.leftIndex || a.rightIndex - b.rightIndex);
  const matchedBaseline = new Set();
  const matchedRevised = new Set();
  const entries = [];

  for (const candidate of candidates) {
    if (matchedBaseline.has(candidate.leftIndex) || matchedRevised.has(candidate.rightIndex)) continue;
    matchedBaseline.add(candidate.leftIndex);
    matchedRevised.add(candidate.rightIndex);
    const before = baselineItems[candidate.leftIndex];
    const after = revisedItems[candidate.rightIndex];
    const classification = classifyPair(before, after, candidate);
    entries.push({
      id: `delta-${before.id}-${after.id}`,
      ...classification,
      category: after.category || before.category || "Other",
      statement: after.statement || after.evidence,
      baselineEvidence: sourceEvidence(before),
      revisedEvidence: sourceEvidence(after),
      heuristicScore: Math.round(candidate.score * 100)
    });
  }

  baselineItems.forEach((item, index) => {
    if (matchedBaseline.has(index)) return;
    entries.push({
      id: `delta-not-restated-${item.id}`,
      status: "not-restated",
      label: "Not restated in update",
      category: item.category || "Other",
      statement: item.statement || item.evidence,
      rationale: "This baseline item does not have a sufficiently similar statement in the follow-up. Silence or omission is not evidence that the client removed or withdrew it.",
      baselineEvidence: sourceEvidence(item),
      revisedEvidence: null,
      heuristicScore: null
    });
  });

  revisedItems.forEach((item, index) => {
    if (matchedRevised.has(index)) return;
    const polarity = polarityOf(item);
    entries.push({
      id: `delta-added-${item.id}`,
      status: "added",
      label: polarity === "negative" ? "New exclusion in update" : polarity === "conditional" ? "New conditional item" : "Appears only in update",
      category: item.category || "Other",
      statement: item.statement || item.evidence,
      rationale: polarity === "negative"
        ? "A new source-backed exclusion appears in the revised request. Confirm whether it changes the agreed boundary."
        : polarity === "conditional"
          ? "A conditionally worded item appears in the revised request. Its condition must be clarified before treating it as agreed scope."
          : "This source-backed requirement appears in the revised request but has no sufficiently similar baseline item. Review whether it is an addition to scope.",
      baselineEvidence: null,
      revisedEvidence: sourceEvidence(item),
      heuristicScore: null
    });
  });

  const statusOrder = { conflict: 0, changed: 1, added: 2, "not-restated": 3, retained: 4 };
  entries.sort((a, b) => statusOrder[a.status] - statusOrder[b.status] || a.category.localeCompare(b.category) || a.statement.localeCompare(b.statement));

  const summary = {
    retained: entries.filter((item) => item.status === "retained").length,
    changed: entries.filter((item) => item.status === "changed").length,
    conflicts: entries.filter((item) => item.status === "conflict").length,
    added: entries.filter((item) => item.status === "added").length,
    notRestated: entries.filter((item) => item.status === "not-restated").length,
    total: entries.length
  };

  return {
    baselineLength: baselineSource.length,
    revisedLength: revisedSource.length,
    entries,
    summary,
    disclaimer: "Scope Drift Sentinel compares two source-grounded requirement snapshots using deterministic text overlap and polarity rules. A match is a review prompt, not semantic proof. Items not restated are not automatically removed. No change is applied to the baseline brief or confirmed scope; a person must review every proposed change."
  };
}

export function serializeScopeDelta(report) {
  if (!report) return "No scope comparison has been completed.";
  const names = {
    retained: "RESTATED",
    changed: "POTENTIAL CHANGES",
    conflict: "EXPLICIT DIRECTION CONFLICTS",
    added: "ITEMS APPEARING ONLY IN UPDATE",
    "not-restated": "NOT RESTATED — NOT PROOF OF REMOVAL"
  };
  const output = [
    "BRIEFREADY — SCOPE DRIFT REPORT",
    `Restated: ${report.summary.retained} · Changed: ${report.summary.changed} · Conflicts: ${report.summary.conflicts} · Added: ${report.summary.added} · Not restated: ${report.summary.notRestated}`
  ];
  for (const status of ["conflict", "changed", "added", "not-restated", "retained"]) {
    const items = report.entries.filter((entry) => entry.status === status);
    if (!items.length) continue;
    output.push(names[status]);
    for (const item of items) {
      output.push(`${item.label}: ${item.statement}`, item.rationale);
      if (item.baselineEvidence) output.push(`Baseline source: “${item.baselineEvidence.quote}”`);
      if (item.revisedEvidence) output.push(`Updated source: “${item.revisedEvidence.quote}”`);
    }
  }
  output.push(report.disclaimer);
  return output.join("\n\n");
}
