import type { Question } from "@/contracts/briefready";

export function applyClientResponse(question: Question, response: string): Question;
export function setClientResponseReviewed(question: Question, reviewed: boolean): Question;
export function setQuestionNotApplicable(question: Question, notApplicable: boolean): Question;
export function getActiveDecisionQuestions(questions?: Question[]): Question[];
export function summarizeDecisionLedger(questions?: Question[]): {
  awaiting: number;
  received: number;
  reviewed: number;
  total: number;
};
