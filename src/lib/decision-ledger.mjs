/**
 * Session-only client decision ledger helpers.
 * Client answers remain untrusted notes until a human explicitly reviews them.
 */

export function applyClientResponse(question, response) {
  const value = typeof response === "string" ? response : "";
  return {
    ...question,
    clientResponse: value,
    responseStatus: value.trim() ? "received" : "awaiting"
  };
}

export function setClientResponseReviewed(question, reviewed) {
  if (!question || typeof question.clientResponse !== "string" || !question.clientResponse.trim()) {
    return { ...question, responseStatus: "awaiting" };
  }
  return {
    ...question,
    responseStatus: reviewed ? "reviewed" : "received"
  };
}

export function setQuestionNotApplicable(question, notApplicable) {
  return { ...question, notApplicable: Boolean(notApplicable) };
}

export function getActiveDecisionQuestions(questions = []) {
  return questions.filter((question) => !question.notApplicable);
}

export function summarizeDecisionLedger(questions = []) {
  const summary = { awaiting: 0, received: 0, reviewed: 0, total: questions.length };
  for (const question of questions) {
    if (question.responseStatus === "reviewed" && question.clientResponse?.trim()) summary.reviewed += 1;
    else if (question.clientResponse?.trim()) summary.received += 1;
    else summary.awaiting += 1;
  }
  return summary;
}
