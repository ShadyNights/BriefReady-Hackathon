/**
 * Deterministic scope-integrity analysis.
 * This module never invents requirements. It derives transparent review signals
 * from already validated requirements, exact evidence spans and missing decisions.
 */

const CONFLICT_CONCEPTS = [
  { id: "authentication", label: "Authentication and user access", pattern: /\b(?:login|log[ -]?in|sign[ -]?up|authentication|user accounts?)\b/i },
  { id: "payments", label: "Payments and checkout", pattern: /\b(?:payments?|checkout|shopping cart|purchase|pay online|payment gateway)\b/i },
  { id: "admin", label: "Administrative interface", pattern: /\b(?:admin(?:istrator)? panel|admin dashboard)\b/i },
  { id: "analytics", label: "Analytics and reporting", pattern: /\b(?:analytics|reporting|reports?)\b/i },
  { id: "notifications", label: "Notifications", pattern: /\bnotifications?\b/i },
  { id: "tracking", label: "Tracking", pattern: /\btracking\b/i },
  { id: "cookies", label: "Cookies", pattern: /\bcookies?\b/i },
  { id: "patient-data", label: "Patient and medical data handling", pattern: /\b(?:patient data|medical records?|health records?)\b/i }
];

const COVERAGE_DIMENSIONS = [
  {
    id: "objective", label: "Project objective", category: "Project objective",
    requirement: /\b(?:goal|objective|purpose|build|create|develop|design|prepare|produce)\b/i,
    missing: /objective|goal|purpose/i, impactAreas: ["Scope", "Acceptance"]
  },
  {
    id: "audience", label: "Target users and audience", category: "Audience",
    requirement: /\b(?:users?|audience|customers?|clients?|students?|teachers?|patients?|nurses?|employees?|administrators?)\b/i,
    missing: /audience|target user|customer segment/i, impactAreas: ["Scope", "UX and accessibility"]
  },
  {
    id: "deliverables", label: "Deliverables and quantities", category: "Deliverable",
    requirement: /\b(?:website|application|app|platform|portal|page|screen|document|report|dashboard|store|module|deliverable)\b/i,
    missing: /page|screen|deliverable|scope|quantity/i, impactAreas: ["Scope", "Cost", "Schedule"]
  },
  {
    id: "features", label: "Functional requirements", category: "Feature",
    requirement: /\b(?:feature|function|search|filter|login|payment|checkout|upload|booking|notification|admin|manage|view|create|edit|delete|export)\b/i,
    missing: /feature|function|admin|functional/i, impactAreas: ["Scope", "Architecture", "Quality"]
  },
  {
    id: "content", label: "Content and asset ownership", category: "Responsibility",
    requirement: /\b(?:content|copy|text|images?|photos?|product data|logo|brand assets?|provided by|supply|supplied)\b/i,
    missing: /content|asset|copy|image|logo/i, impactAreas: ["Schedule", "Responsibilities", "Acceptance"]
  },
  {
    id: "design", label: "Design and experience", category: "Design",
    requirement: /\b(?:design|modern|professional|premium|simple|intuitive|responsive|accessibility|brand|visual)\b/i,
    missing: /design|visual|brand/i, impactAreas: ["UX and accessibility", "Scope", "Schedule"]
  },
  {
    id: "technical", label: "Technical constraints and platform", category: "Constraint",
    requirement: /\b(?:technology|tech stack|framework|platform|browser|ios|android|web|mobile|flutter|react|node|python|hosting|performance|compatibility)\b/i,
    missing: /technical|technology|platform|browser|framework/i, impactAreas: ["Architecture", "Cost", "Schedule"]
  },
  {
    id: "integrations", label: "Integrations and data sources", category: "Integration",
    requirement: /\b(?:integrat(?:e|ion|ions)|api|webhook|payment provider|razorpay|stripe|crm|erp|data source|import|export|sync)\b/i,
    missing: /integration|data source|api connection/i, impactAreas: ["Architecture", "Security and privacy", "Schedule"]
  },
  {
    id: "timeline-budget", label: "Timeline and budget", category: "Timeline",
    requirement: /\b(?:deadline|launch|deliver|delivery|by\s+\d|\d{4}-\d{2}-\d{2}|budget|₹|\$|€|\bINR\b)\b/i,
    missing: /timeline|deadline|launch|date|schedule|budget|commercial|cost/i, impactAreas: ["Schedule", "Cost", "Dependencies"]
  },
  {
    id: "responsibilities", label: "Responsibilities and approvals", category: "Responsibility",
    requirement: /\b(?:client will|we will|i will|responsible|provided by|approv(?:e|al)|owner|access|feedback)\b/i,
    missing: /responsibilit|approval owner|approver/i, impactAreas: ["Responsibilities", "Schedule", "Dependencies"]
  },
  {
    id: "acceptance", label: "Acceptance and definition of done", category: "Acceptance",
    requirement: /\b(?:acceptance|definition of done|success criteria|approved when|must pass|test criteria|complete when)\b/i,
    missing: /acceptance|definition of done|success criteria/i, impactAreas: ["Quality", "Acceptance", "Schedule"]
  },
  {
    id: "security", label: "Security, privacy and data handling", category: "Security",
    requirement: /\b(?:security|privacy|personal data|patient data|encrypt|encryption|retention|store data|delete data|access control|confidential|authentication)\b/i,
    missing: /privacy|security|data access|retention/i, impactAreas: ["Security and privacy", "Architecture", "Compliance review"]
  },
  {
    id: "operations", label: "Deployment, support and handover", category: "Operations",
    requirement: /\b(?:deploy|deployment|hosting|domain|maintenance|support|handover|training|backup|monitoring|operation)\b/i,
    missing: /hosting|deployment|domain|maintenance|post.launch|support|handover/i, impactAreas: ["Operations", "Cost", "Responsibilities"]
  }
];

function requirementPolarity(item) {
  return item.polarity || "positive";
}

function getConflictEvidence(items) {
  return items.map((item) => ({
    requirementId: item.id,
    quote: item.evidence,
    start: item.start,
    end: item.end,
    polarity: requirementPolarity(item)
  }));
}

function deriveConflicts(requirements) {
  const conflicts = [];
  for (const concept of CONFLICT_CONCEPTS) {
    const matching = requirements.filter((item) => concept.pattern.test(`${item.statement} ${item.evidence}`));
    const positive = matching.filter((item) => requirementPolarity(item) === "positive");
    const negative = matching.filter((item) => requirementPolarity(item) === "negative");
    if (!positive.length || !negative.length) continue;
    const evidence = [...positive, ...negative];
    conflicts.push({
      id: `conflict-${concept.id}`,
      title: `Conflicting direction: ${concept.label}`,
      severity: "High",
      explanation: `The request contains both an inclusion and an exclusion related to ${concept.label.toLowerCase()}. BriefReady will not choose which instruction takes precedence.`,
      evidence: getConflictEvidence(evidence),
      question: `Should ${concept.label.toLowerCase()} be included or excluded? Please confirm the intended scope.`
    });
  }
  return conflicts;
}

function deriveCoverage(requirements, missingDecisions, source = "") {
  const missing = missingDecisions.filter((item) => !item.notApplicable);
  return COVERAGE_DIMENSIONS.map((dimension) => {
    const linkedRequirements = requirements.filter((item) => {
      const matchesCategory = dimension.category && item.category.toLowerCase() === dimension.category.toLowerCase();
      const matchesText = dimension.requirement.test(`${item.statement} ${item.evidence}`);
      const objectiveContext = dimension.id === "objective" && item.category === "Deliverable" && /\bfor\s+(?:my|our|the)\s+[\w-]+/i.test(source);
      return matchesCategory || matchesText || objectiveContext;
    });
    const linkedDecisions = missing.filter((item) => dimension.missing.test(item.field));
    const hasUnclear = linkedRequirements.some((item) => item.status === "Unclear" || requirementPolarity(item) === "conditional");
    const hasAddressed = linkedRequirements.some((item) => item.status === "Confirmed");
    let state = "Not mentioned";
    let explanation = "No matching source evidence or clarification decision was identified for this dimension. Review whether it applies to this project.";
    if (hasUnclear || linkedDecisions.length) {
      state = "Needs clarification";
      explanation = linkedDecisions[0]?.explanation || "The request mentions this area but leaves an important detail unresolved.";
    } else if (hasAddressed) {
      state = "Addressed in request";
      explanation = "At least one matching requirement is explicitly stated. This does not mean the entire dimension is complete.";
    }
    return {
      id: dimension.id,
      label: dimension.label,
      state,
      explanation,
      impactAreas: dimension.impactAreas,
      linkedRequirementIds: linkedRequirements.map((item) => item.id),
      linkedDecisionIds: linkedDecisions.map((item) => item.id)
    };
  });
}

function impactsForCategory(category, field) {
  const value = `${category || ""} ${field || ""}`.toLowerCase();
  if (/security|privacy|retention|personal data|patient/.test(value)) return ["Security and privacy", "Architecture", "Compliance review"];
  if (/integrat|api|data source|payment provider/.test(value)) return ["Architecture", "Security and privacy", "Schedule"];
  if (/timeline|deadline|launch|date|schedule/.test(value)) return ["Schedule", "Cost", "Dependencies"];
  if (/budget|commercial|cost|price/.test(value)) return ["Cost", "Scope", "Schedule"];
  if (/design|visual|brand|experience/.test(value)) return ["UX and accessibility", "Scope", "Schedule"];
  if (/acceptance|definition of done|success/.test(value)) return ["Quality", "Acceptance", "Schedule"];
  if (/responsibilit|approval|owner|content|asset/.test(value)) return ["Responsibilities", "Schedule", "Dependencies"];
  if (/technical|technology|platform|browser|framework/.test(value)) return ["Architecture", "Cost", "Schedule"];
  if (/page|screen|scope|deliverable|feature|admin|payment|checkout/.test(value)) return ["Scope", "Cost", "Schedule", "Architecture"];
  return ["Scope", "Schedule", "Acceptance"];
}

function impactExplanation(areas) {
  return `This decision can affect ${areas.join(", ").toLowerCase()}. The impact mapping is a transparent category-based planning aid, not a cost or timeline estimate.`;
}

function deriveImpacts(requirements, missingDecisions) {
  const unresolvedRequirements = requirements.filter((item) => item.status === "Unclear" || requirementPolarity(item) === "conditional");
  const requirementImpacts = unresolvedRequirements.map((item) => {
    const areas = impactsForCategory(item.category, item.statement);
    return {
      id: `impact-${item.id}`,
      linkedId: item.id,
      linkedType: "requirement",
      title: item.statement,
      level: item.category === "Timeline" || item.category === "Feature" ? "High" : "Medium",
      impactAreas: areas,
      explanation: impactExplanation(areas)
    };
  });
  const decisionImpacts = missingDecisions.filter((item) => !item.notApplicable).map((item) => {
    const areas = impactsForCategory(item.category, item.field);
    return {
      id: `impact-${item.id}`,
      linkedId: item.id,
      linkedType: "decision",
      title: item.field,
      level: item.priority,
      impactAreas: areas,
      explanation: impactExplanation(areas)
    };
  });
  const priority = { High: 0, Medium: 1, Low: 2 };
  return [...requirementImpacts, ...decisionImpacts].sort((a, b) => priority[a.level] - priority[b.level]);
}

export function deriveScopeIntegrity(requirements = [], missingDecisions = [], source = "") {
  const conflicts = deriveConflicts(requirements);
  const coverage = deriveCoverage(requirements, missingDecisions, source);
  const impacts = deriveImpacts(requirements, missingDecisions);
  return {
    conflicts,
    coverage,
    impacts,
    summary: {
      highImpactOpen: impacts.filter((item) => item.level === "High").length,
      mediumImpactOpen: impacts.filter((item) => item.level === "Medium").length,
      lowImpactOpen: impacts.filter((item) => item.level === "Low").length,
      conflicts: conflicts.length,
      dimensionsAddressed: coverage.filter((item) => item.state === "Addressed in request").length,
      dimensionsNeedClarification: coverage.filter((item) => item.state === "Needs clarification").length,
      dimensionsNotMentioned: coverage.filter((item) => item.state === "Not mentioned").length
    }
  };
}
