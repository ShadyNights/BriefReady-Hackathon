import test from "node:test";
import assert from "node:assert/strict";
import { applyClientResponse, getActiveDecisionQuestions, setClientResponseReviewed, setQuestionNotApplicable, summarizeDecisionLedger } from "../src/lib/decision-ledger.mjs";

const base = { id: "question-1", question: "What launch date should we use?", priority: "High", reason: "Affects schedule.", linkedId: "missing-date" };

test("new decision starts awaiting a client response", () => {
  const result = applyClientResponse(base, "");
  assert.equal(result.responseStatus, "awaiting");
  assert.equal(result.clientResponse, "");
});

test("recording a client response moves the decision to received, not reviewed", () => {
  const result = applyClientResponse(base, "Launch on 20 January.");
  assert.equal(result.clientResponse, "Launch on 20 January.");
  assert.equal(result.responseStatus, "received");
});

test("human review requires a non-empty client response", () => {
  const result = setClientResponseReviewed(base, true);
  assert.equal(result.responseStatus, "awaiting");
});

test("a recorded response can be explicitly marked reviewed", () => {
  const received = applyClientResponse(base, "Launch on 20 January.");
  const result = setClientResponseReviewed(received, true);
  assert.equal(result.responseStatus, "reviewed");
});

test("editing a previously reviewed answer resets it to received", () => {
  const reviewed = setClientResponseReviewed(applyClientResponse(base, "Launch on 20 January."), true);
  const edited = applyClientResponse(reviewed, "Launch on 22 January instead.");
  assert.equal(edited.responseStatus, "received");
});

test("clearing a response resets the decision to awaiting", () => {
  const reviewed = setClientResponseReviewed(applyClientResponse(base, "Launch on 20 January."), true);
  const cleared = applyClientResponse(reviewed, "   ");
  assert.equal(cleared.responseStatus, "awaiting");
});

test("reopening review preserves the client response", () => {
  const reviewed = setClientResponseReviewed(applyClientResponse(base, "Client confirmed 20 January."), true);
  const reopened = setClientResponseReviewed(reviewed, false);
  assert.equal(reopened.responseStatus, "received");
  assert.equal(reopened.clientResponse, "Client confirmed 20 January.");
});

test("ledger summary distinguishes awaiting, received and reviewed decisions", () => {
  const questions = [
    base,
    applyClientResponse({ ...base, id: "question-2" }, "Need to confirm with finance."),
    setClientResponseReviewed(applyClientResponse({ ...base, id: "question-3" }, "Confirmed."), true)
  ];
  assert.deepEqual(summarizeDecisionLedger(questions), { awaiting: 1, received: 1, reviewed: 1, total: 3 });
});

test("summary treats invalid reviewed state without an answer as awaiting", () => {
  const invalid = { ...base, responseStatus: "reviewed", clientResponse: "" };
  assert.deepEqual(summarizeDecisionLedger([invalid]), { awaiting: 1, received: 0, reviewed: 0, total: 1 });
});


test("marking a question not applicable preserves its recorded response and identity", () => {
  const reviewed = setClientResponseReviewed(applyClientResponse(base, "Client confirmed 20 January."), true);
  const hidden = setQuestionNotApplicable(reviewed, true);
  assert.equal(hidden.id, base.id);
  assert.equal(hidden.clientResponse, "Client confirmed 20 January.");
  assert.equal(hidden.responseStatus, "reviewed");
  assert.equal(hidden.notApplicable, true);
});

test("active decision questions omit not-applicable items without mutating them", () => {
  const active = { ...base, id: "active" };
  const hidden = setQuestionNotApplicable({ ...base, id: "hidden" }, true);
  assert.deepEqual(getActiveDecisionQuestions([active, hidden]).map((item) => item.id), ["active"]);
  assert.equal(hidden.notApplicable, true);
});
