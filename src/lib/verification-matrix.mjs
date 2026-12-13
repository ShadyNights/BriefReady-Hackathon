/**
 * Acceptance Verification Matrix.
 * Pure domain logic: derive editable verification drafts from source-grounded,
 * confirmed requirements. Suggested checks are never client-approved criteria.
 */

const ALLOWED_CATEGORIES = new Set([
  "Deliverable", "Feature", "Design", "Timeline", "Responsibility",
  "Acceptance", "Constraint", "Other"
]);
const TESTABLE_CATEGORIES = new Set([
  "Deliverable", "Feature", "Design", "Timeline", "Responsibility", "Acceptance", "Constraint"
]);

const HIGH_RISK = /\b(?:security|privacy|personal data|patient data|payment|checkout|authentication|authori[sz]ation|permission|access control|encryption|credential|sensitive data)\b/i;

function isValidEvidence(source, item) {
  return typeof source === "string"
    && typeof item?.evidence === "string"
    && item.evidence.length > 0
    && Number.isInteger(item.start)
    && Number.isInteger(item.end)
    && item.start >= 0
    && item.end > item.start
    && item.end <= source.length
    && source.slice(item.start, item.end) === item.evidence
    && item.statement === item.evidence;
}

function verificationProfile(item) {
  if (item.polarity === "negative") {
    return {
      type: "Exclusion verification",
      method: "Verify that the prohibited behaviour or capability is absent from the agreed implementation.",
      expectedObservation: "The prohibited behaviour is not available or performed in the agreed test conditions."
    };
  }

  switch (item.category) {
    case "Deliverable":
      return {
        type: "Deliverable inspection",
        method: "Inspect the delivered page, screen, document or component against the stated requirement.",
        expectedObservation: "The named deliverable is present and corresponds to the source-backed requirement."
      };
    case "Feature":
      return {
        type: "Functional scenario",
        method: "Execute a repeatable user or system scenario that demonstrates the stated capability.",
        expectedObservation: "The behaviour described in the requirement can be demonstrated in the agreed environment."
      };
    case "Design":
      return {
        type: "Experience review",
        method: "Review the implemented experience against the explicit design or interaction statement.",
        expectedObservation: "The delivered experience can be compared with the stated design requirement; subjective wording still needs agreed references."
      };
    case "Timeline":
      return {
        type: "Milestone verification",
        method: "Compare the recorded milestone or delivery event with the exact date or duration stated in the source.",
        expectedObservation: "The recorded milestone can be compared with the stated timeline and its agreed start point and timezone."
      };
    case "Responsibility":
      return {
        type: "Ownership and handoff review",
        method: "Review the project handoff or responsibility record against the party and action stated in the request.",
        expectedObservation: "The named responsibility or handoff is visible in the agreed project record."
      };
    case "Acceptance":
      return {
        type: "Acceptance review",
        method: "Use the explicitly stated acceptance requirement as the starting review basis and agree how it will be demonstrated.",
        expectedObservation: "The review can be performed against the stated acceptance requirement; any missing measurement method remains to be agreed."
      };
    case "Constraint":
      return {
        type: "Constraint verification",
        method: "Inspect configuration or run a targeted check that demonstrates compliance with the stated constraint.",
        expectedObservation: "The implementation or configuration can be shown to respect the source-backed constraint."
      };
    default:
      return {
        type: "Manual requirement review",
        method: "Prepare a repeatable demonstration or inspection that checks the stated requirement.",
        expectedObservation: "A reviewer can compare the delivered result with the exact source-backed statement."
      };
  }
}

function priorityFor(item) {
  if (HIGH_RISK.test(`${item.category} ${item.statement}`) || item.polarity === "negative") return "High";
  if (["Deliverable", "Feature", "Acceptance", "Constraint"].includes(item.category)) return "Medium";
  return "Low";
}

function stableId(item, index) {
  const safe = String(item.id || `requirement-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64);
  return `verify-${safe}-${index + 1}`;
}

/** @param {Array<Record<string, any>>} requirements @param {string} source */
export function deriveVerificationMatrix(requirements = [], source = "") {
  if (!Array.isArray(requirements) || typeof source !== "string") {
    throw new TypeError("A requirement array and original source string are required.");
  }

  const validConfirmed = requirements.filter((item) =>
    item
    && item.status === "Confirmed"
    && (item.polarity === "positive" || item.polarity === "negative")
    && ALLOWED_CATEGORIES.has(item.category)
    && (TESTABLE_CATEGORIES.has(item.category) || item.isDeliverable === true)
    && isValidEvidence(source, item)
  );

  const cases = validConfirmed.map((item, index) => {
    const profile = verificationProfile(item);
    const explicitAcceptance = item.category === "Acceptance";
    return {
      id: stableId(item, index),
      requirementId: item.id,
      type: profile.type,
      title: `${profile.type}: ${item.statement}`,
      requirement: item.statement,
      category: item.category,
      polarity: item.polarity,
      evidence: item.evidence,
      start: item.start,
      end: item.end,
      priority: priorityFor(item),
      verificationMethod: profile.method,
      expectedObservation: profile.expectedObservation,
      acceptanceCriteria: explicitAcceptance
        ? "Start with the stated acceptance requirement. Agree a measurable pass/fail method before sign-off."
        : "To be agreed by the implementation team and client. The source request does not define a complete measurable pass/fail threshold.",
      testDataNotes: "To be defined by the implementation team before execution.",
      reviewStatus: "draft",
      notes: ""
    };
  });

  const sourceBackedConfirmed = requirements.filter((item) => item?.status === "Confirmed" && isValidEvidence(source, item)).length;
  const unresolved = requirements.filter((item) => item?.status === "Unclear" || item?.polarity === "conditional").length;

  return {
    cases,
    summary: {
      total: cases.length,
      positive: cases.filter((item) => item.polarity === "positive").length,
      exclusions: cases.filter((item) => item.polarity === "negative").length,
      highPriority: cases.filter((item) => item.priority === "High").length,
      reviewed: 0,
      needsReview: cases.length,
      unresolvedNotConverted: unresolved,
      confirmedWithoutVerificationDraft: Math.max(0, sourceBackedConfirmed - cases.length)
    },
    disclaimer: "This is a proposed verification plan derived from confirmed source-backed requirements. It is not a test execution report, client-approved acceptance criteria, security certification or proof that the implementation works. Review each method, define test data and agree measurable pass/fail criteria before execution."
  };
}

const EDITABLE_FIELDS = new Set(["verificationMethod", "expectedObservation", "acceptanceCriteria", "testDataNotes", "notes"]);

/** Immutable, bounded editing of a generated verification draft. */
export function updateVerificationCase(matrix, caseId, patch) {
  if (!matrix || !Array.isArray(matrix.cases) || !caseId || !patch || typeof patch !== "object") return matrix;
  const safePatch = {};
  for (const [key, value] of Object.entries(patch)) {
    if (EDITABLE_FIELDS.has(key) && typeof value === "string") safePatch[key] = value.slice(0, 2_000);
  }
  const hasContentEdit = Object.keys(safePatch).some((key) => EDITABLE_FIELDS.has(key));
  if (hasContentEdit) {
    // Any content change invalidates the previous team review, even if a caller
    // attempts to combine the edit with reviewStatus: "reviewed".
    safePatch.reviewStatus = "draft";
  } else if (typeof patch.reviewStatus === "string" && ["draft", "reviewed"].includes(patch.reviewStatus)) {
    safePatch.reviewStatus = patch.reviewStatus;
  }
  const exists = matrix.cases.some((item) => item.id === caseId);
  if (!exists) return matrix;
  const cases = matrix.cases.map((item) => item.id === caseId ? { ...item, ...safePatch } : item);
  return {
    ...matrix,
    cases,
    summary: {
      ...matrix.summary,
      reviewed: cases.filter((item) => item.reviewStatus === "reviewed").length,
      needsReview: cases.filter((item) => item.reviewStatus !== "reviewed").length
    }
  };
}

export function serializeVerificationMatrix(matrix) {
  if (!matrix || !Array.isArray(matrix.cases)) return "BRIEFREADY — ACCEPTANCE VERIFICATION MATRIX\nNo verification cases are available.";
  return [
    "BRIEFREADY — ACCEPTANCE VERIFICATION MATRIX",
    `Cases: ${matrix.summary.total} · Positive: ${matrix.summary.positive} · Exclusions: ${matrix.summary.exclusions} · High priority: ${matrix.summary.highPriority}`,
    ...matrix.cases.map((item, index) => [
      `${index + 1}. ${item.title}`,
      `Requirement: ${item.requirement}`,
      `Source: “${item.evidence}” [${item.start}, ${item.end}]`,
      `Priority: ${item.priority} · Review: ${item.reviewStatus === "reviewed" ? "Reviewed by team" : "Draft — review required"}`,
      `Suggested method: ${item.verificationMethod}`,
      `Expected observation: ${item.expectedObservation}`,
      `Acceptance criteria: ${item.acceptanceCriteria}`,
      `Test data: ${item.testDataNotes}`,
      item.notes ? `Team notes: ${item.notes}` : ""
    ].filter(Boolean).join("\n")),
    matrix.disclaimer
  ].filter(Boolean).join("\n\n");
}
