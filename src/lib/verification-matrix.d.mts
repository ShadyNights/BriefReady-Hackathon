import type { VerificationCase, VerificationMatrix } from "../contracts/briefready";

export function deriveVerificationMatrix(requirements?: Array<Record<string, unknown>>, source?: string): VerificationMatrix;
export function updateVerificationCase(matrix: VerificationMatrix, caseId: string, patch: Partial<VerificationCase>): VerificationMatrix;
export function serializeVerificationMatrix(matrix: VerificationMatrix): string;
