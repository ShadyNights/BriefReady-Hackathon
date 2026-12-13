export type Status = "Confirmed" | "Unclear" | "Missing";
export type Priority = "High" | "Medium" | "Low";
export type Polarity = "positive" | "negative" | "conditional";

export type Requirement = {
  id: string;
  status: Exclude<Status, "Missing">;
  category: string;
  statement: string;
  evidence: string;
  start: number;
  end: number;
  rationale: string;
  isDeliverable: boolean;
  polarity?: Polarity;
};

export type MissingDecision = {
  id: string;
  field: string;
  category: string;
  explanation: string;
  priority: Priority;
  question: string;
  status: "Missing";
  notApplicable: boolean;
};

export type ChecklistItem = {
  id: string;
  text: string;
  linkedId: string;
  completed: boolean;
  notApplicable?: boolean;
};

export type Question = {
  id: string;
  question: string;
  priority: Priority;
  reason: string;
  linkedId: string;
  clientResponse?: string;
  responseStatus?: "awaiting" | "received" | "reviewed";
  notApplicable?: boolean;
};

export type Brief = {
  projectObjective: string;
  confirmedScope: string[];
  designAndExperience: string[];
  timelineAndConstraints: string[];
  responsibilities: string[];
  acceptanceCriteria: string[];
  unresolvedDecisions: string[];
};

export type ImpactArea =
  | "Scope" | "Cost" | "Schedule" | "Architecture" | "Security and privacy"
  | "Quality" | "Acceptance" | "UX and accessibility" | "Dependencies"
  | "Responsibilities" | "Compliance review" | "Operations";

export type ScopeConflictEvidence = {
  requirementId: string;
  quote: string;
  start: number;
  end: number;
  polarity: Polarity;
};

export type ScopeConflict = {
  id: string;
  title: string;
  severity: "High" | "Medium";
  explanation: string;
  evidence: ScopeConflictEvidence[];
  question: string;
};

export type ScopeCoverageDimension = {
  id: string;
  label: string;
  state: "Addressed in request" | "Needs clarification" | "Not mentioned";
  explanation: string;
  impactAreas: ImpactArea[];
  linkedRequirementIds: string[];
  linkedDecisionIds: string[];
};

export type ScopeImpact = {
  id: string;
  linkedId: string;
  linkedType: "requirement" | "decision";
  title: string;
  level: Priority;
  impactAreas: ImpactArea[];
  explanation: string;
};

export type ScopeIntegrity = {
  conflicts: ScopeConflict[];
  coverage: ScopeCoverageDimension[];
  impacts: ScopeImpact[];
  summary: {
    highImpactOpen: number;
    mediumImpactOpen: number;
    lowImpactOpen: number;
    conflicts: number;
    dimensionsAddressed: number;
    dimensionsNeedClarification: number;
    dimensionsNotMentioned: number;
  };
};

export type ReadinessState = "Addressed in request" | "Needs clarification" | "Not mentioned" | "Not applicable";

export type ReadinessEvidence = { quote: string; start: number; end: number };

export type ReadinessDimension = {
  id: string;
  label: string;
  priority: "High" | "Medium";
  state: ReadinessState;
  explanation: string;
  question: string;
  evidence: ReadinessEvidence[];
  impactAreas: ImpactArea[];
};

export type BuildReadiness = {
  dimensions: ReadinessDimension[];
  summary: { addressed: number; needsClarification: number; notMentioned: number; notApplicable: number; highPriorityOpen: number };
  disclaimer: string;
};

export type VerificationPriority = "High" | "Medium" | "Low";
export type VerificationReviewStatus = "draft" | "reviewed";

export type VerificationCase = {
  id: string;
  requirementId: string;
  type: string;
  title: string;
  requirement: string;
  category: string;
  polarity: "positive" | "negative";
  evidence: string;
  start: number;
  end: number;
  priority: VerificationPriority;
  verificationMethod: string;
  expectedObservation: string;
  acceptanceCriteria: string;
  testDataNotes: string;
  reviewStatus: VerificationReviewStatus;
  notes: string;
};

export type VerificationMatrix = {
  cases: VerificationCase[];
  summary: {
    total: number;
    positive: number;
    exclusions: number;
    highPriority: number;
    reviewed: number;
    needsReview: number;
    unresolvedNotConverted: number;
    confirmedWithoutVerificationDraft: number;
  };
  disclaimer: string;
};

export type AnalysisResult = {
  originalRequest: string;
  mode: "rules" | "ai";
  generatedAt: string;
  requirements: Requirement[];
  missingDecisions: MissingDecision[];
  brief: Brief;
  checklist: {
    confirmedDeliverables: ChecklistItem[];
    clarificationTasks: ChecklistItem[];
  };
  questions: Question[];
  integrity: ScopeIntegrity;
  readiness: BuildReadiness;
  verificationMatrix: VerificationMatrix;
};

export type ScopeDeltaStatus = "retained" | "changed" | "conflict" | "added" | "not-restated";

export type ScopeDeltaEvidence = {
  requirementId: string;
  quote: string;
  start: number;
  end: number;
  status: Exclude<Status, "Missing">;
  polarity: Polarity;
  category: string;
};

export type ScopeDeltaEntry = {
  id: string;
  status: ScopeDeltaStatus;
  label: string;
  category: string;
  statement: string;
  rationale: string;
  baselineEvidence: ScopeDeltaEvidence | null;
  revisedEvidence: ScopeDeltaEvidence | null;
  heuristicScore: number | null;
};

export type ScopeDeltaReport = {
  baselineLength: number;
  revisedLength: number;
  entries: ScopeDeltaEntry[];
  summary: {
    retained: number;
    changed: number;
    conflicts: number;
    added: number;
    notRestated: number;
    total: number;
  };
  disclaimer: string;
};

export type AnalysisTab = "review" | "integrity" | "readiness" | "brief" | "checklist" | "questions" | "scope-delta" | "verification";
