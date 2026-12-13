import { z } from "zod";

export const ModelAnalysisSchema = z.object({
  requirements: z.array(z.object({
    status: z.enum(["Confirmed", "Unclear"]),
    category: z.string().min(1).max(40),
    statement: z.string().min(1).max(500),
    evidence: z.string().min(1).max(500),
    rationale: z.string().min(1).max(500),
    isDeliverable: z.boolean()
  }).strict()).max(60),
  missingDecisions: z.array(z.object({
    field: z.string().min(1).max(120),
    category: z.string().min(1).max(40),
    explanation: z.string().min(1).max(500),
    priority: z.enum(["High", "Medium", "Low"]),
    question: z.string().min(1).max(300)
  }).strict()).max(30)
}).strict();
