import type { AnalysisResult, ScopeDeltaReport } from "../contracts/briefready";

export function compareScopeSnapshots(
  baseline: Pick<AnalysisResult, "originalRequest" | "requirements">,
  revised: Pick<AnalysisResult, "originalRequest" | "requirements">
): ScopeDeltaReport;

export function serializeScopeDelta(report: ScopeDeltaReport | null | undefined): string;
