import test from "node:test";
import assert from "node:assert/strict";
import { deriveVerificationMatrix, serializeVerificationMatrix, updateVerificationCase } from "../src/lib/verification-matrix.mjs";

function requirement(source, overrides = {}) {
  const evidence = overrides.evidence || source;
  const start = overrides.start ?? source.indexOf(evidence);
  return {
    id: overrides.id || "req-1",
    status: overrides.status || "Confirmed",
    category: overrides.category || "Feature",
    statement: overrides.statement || evidence,
    evidence,
    start,
    end: overrides.end ?? start + evidence.length,
    polarity: overrides.polarity || "positive",
    isDeliverable: overrides.isDeliverable ?? true,
    ...overrides
  };
}

test("creates a traceable verification draft from a confirmed positive requirement", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  assert.equal(matrix.cases.length, 1);
  assert.equal(matrix.cases[0].evidence, source);
  assert.equal(source.slice(matrix.cases[0].start, matrix.cases[0].end), matrix.cases[0].evidence);
  assert.equal(matrix.cases[0].polarity, "positive");
  assert.match(matrix.cases[0].acceptanceCriteria, /To be agreed/);
});

test("creates an exclusion verification rather than a positive deliverable", () => {
  const source = "Do not store patient data.";
  const matrix = deriveVerificationMatrix([requirement(source, { polarity: "negative", category: "Constraint" })], source);
  assert.equal(matrix.cases[0].type, "Exclusion verification");
  assert.match(matrix.cases[0].verificationMethod, /prohibited behaviour.*absent/i);
  assert.equal(matrix.summary.exclusions, 1);
});

test("does not promote unclear or conditional requirements into verification scope", () => {
  const source = "If time permits, include analytics.";
  const matrix = deriveVerificationMatrix([requirement(source, { status: "Unclear", polarity: "conditional" })], source);
  assert.equal(matrix.cases.length, 0);
  assert.equal(matrix.summary.unresolvedNotConverted, 1);
});

test("rejects evidence with invalid source offsets", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source, { start: 0, end: 5 })], source);
  assert.equal(matrix.cases.length, 0);
});

test("rejects paraphrased statement that does not equal the source evidence", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source, { statement: "Users can schedule appointments" })], source);
  assert.equal(matrix.cases.length, 0);
});

test("does not create a verification case for an unsupported category", () => {
  const source = "The client likes blue.";
  const matrix = deriveVerificationMatrix([requirement(source, { category: "Unsupported" })], source);
  assert.equal(matrix.cases.length, 0);
});

test("uses higher priority for security and privacy verification", () => {
  const source = "The application must encrypt personal data.";
  const matrix = deriveVerificationMatrix([requirement(source, { category: "Constraint" })], source);
  assert.equal(matrix.cases[0].priority, "High");
});

test("does not invent pass criteria or test data", () => {
  const source = "Build a responsive website.";
  const matrix = deriveVerificationMatrix([requirement(source, { category: "Deliverable" })], source);
  assert.match(matrix.cases[0].acceptanceCriteria, /does not define a complete measurable pass\/fail threshold/i);
  assert.match(matrix.cases[0].testDataNotes, /To be defined/);
});

test("allows bounded edits and recalculates team review counts", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const caseId = matrix.cases[0].id;
  const edited = updateVerificationCase(matrix, caseId, { notes: "Use a test customer account." });
  assert.equal(edited.cases[0].notes, "Use a test customer account.");
  assert.equal(edited.summary.reviewed, 0);
  assert.equal(edited.summary.needsReview, 1);
  const changed = updateVerificationCase(edited, caseId, { reviewStatus: "reviewed" });
  assert.equal(changed.summary.reviewed, 1);
  assert.equal(changed.summary.needsReview, 0);
  assert.equal(matrix.cases[0].notes, "");
});

test("does not allow edits to evidence, ids, or arbitrary fields", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const changed = updateVerificationCase(matrix, matrix.cases[0].id, { evidence: "invented", id: "changed", requirement: "changed", notes: "ok" });
  assert.equal(changed.cases[0].evidence, source);
  assert.equal(changed.cases[0].id, matrix.cases[0].id);
  assert.equal(changed.cases[0].requirement, source);
  assert.equal(changed.cases[0].notes, "ok");
});

test("serializes the verification matrix with evidence and the non-approval disclaimer", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const text = serializeVerificationMatrix(matrix);
  assert.match(text, /ACCEPTANCE VERIFICATION MATRIX/);
  assert.ok(text.includes(source));
  assert.match(text, /not a test execution report, client-approved acceptance criteria/i);
});

test("empty or malformed matrix input produces a safe empty matrix", () => {
  const matrix = deriveVerificationMatrix([], "");
  assert.equal(matrix.cases.length, 0);
  assert.equal(matrix.summary.total, 0);
  assert.throws(() => deriveVerificationMatrix(null, ""), TypeError);
  assert.throws(() => deriveVerificationMatrix([], null), TypeError);
});


test("does not create a verification case for a generic non-deliverable Other statement", () => {
  const source = "The client prefers blue.";
  const matrix = deriveVerificationMatrix([requirement(source, { category: "Other", isDeliverable: false })], source);
  assert.equal(matrix.cases.length, 0);
});

test("creates a verification case for explicit negative constraints even when they are not deliverables", () => {
  const source = "Do not use React.";
  const matrix = deriveVerificationMatrix([requirement(source, { category: "Constraint", polarity: "negative", isDeliverable: false })], source);
  assert.equal(matrix.cases.length, 1);
  assert.equal(matrix.cases[0].type, "Exclusion verification");
});

test("edits cannot inject unbounded text into a verification draft", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const changed = updateVerificationCase(matrix, matrix.cases[0].id, { notes: "x".repeat(3000) });
  assert.equal(changed.cases[0].notes.length, 2000);
});

test("expected observation is editable and editing it reopens a reviewed case", () => {
  const source = "Customers can search products by name.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const reviewed = updateVerificationCase(matrix, matrix.cases[0].id, { reviewStatus: "reviewed" });
  const edited = updateVerificationCase(reviewed, matrix.cases[0].id, {
    expectedObservation: "The result list contains products matching the entered name.",
    reviewStatus: "draft"
  });
  assert.equal(edited.cases[0].expectedObservation, "The result list contains products matching the entered name.");
  assert.equal(edited.cases[0].reviewStatus, "draft");
  assert.equal(edited.summary.reviewed, 0);
  assert.equal(edited.summary.needsReview, 1);
});

test("verification review totals stay consistent after reopening a reviewed case", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const reviewed = updateVerificationCase(matrix, matrix.cases[0].id, { reviewStatus: "reviewed" });
  const reopened = updateVerificationCase(reviewed, matrix.cases[0].id, { reviewStatus: "draft" });
  assert.equal(reopened.summary.reviewed, 0);
  assert.equal(reopened.summary.needsReview, 1);
});


test("content edits cannot be combined with reviewed status in the same update", () => {
  const source = "Customers can book appointments.";
  const matrix = deriveVerificationMatrix([requirement(source)], source);
  const reviewed = updateVerificationCase(matrix, matrix.cases[0].id, { reviewStatus: "reviewed" });
  const attempted = updateVerificationCase(reviewed, matrix.cases[0].id, {
    expectedObservation: "The booking flow can be completed.",
    reviewStatus: "reviewed"
  });
  assert.equal(attempted.cases[0].expectedObservation, "The booking flow can be completed.");
  assert.equal(attempted.cases[0].reviewStatus, "draft");
  assert.equal(attempted.summary.reviewed, 0);
  assert.equal(attempted.summary.needsReview, 1);
});

test("duplicate source requirement identifiers produce unique verification case identifiers", () => {
  const source = "Customers can book appointments. Customers can search products.";
  const first = requirement(source, { id: "duplicate", evidence: "Customers can book appointments." });
  const second = requirement(source, { id: "duplicate", evidence: "Customers can search products.", start: source.indexOf("Customers can search products.") });
  const matrix = deriveVerificationMatrix([first, second], source);
  assert.equal(matrix.cases.length, 2);
  assert.notEqual(matrix.cases[0].id, matrix.cases[1].id);
});
