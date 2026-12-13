export type SensitiveFinding = {
  id: string;
  detectorId: string;
  label: string;
  kind: "credential" | "personal-data";
  severity: "high" | "medium";
  start: number;
  end: number;
  maskedValue: string;
  replacement: string;
  advice: string;
};
export function scanSensitiveInput(source: string): SensitiveFinding[];
export function redactSensitiveInput(source: string, findingIds: string[]): { text: string; redactedCount: number };
