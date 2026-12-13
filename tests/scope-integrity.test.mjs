import test from "node:test";
import assert from "node:assert/strict";
import { analyseWithRules, buildResult } from "../src/lib/core.mjs";
import { deriveScopeIntegrity } from "../src/lib/scope-integrity.mjs";

const demo = "Build a modern website for my clothing business quickly. It should have product pages and an admin panel. I need it launched next month.";

test("every analysis includes a scope integrity summary", () => {
  const result = analyseWithRules(demo);
  assert.ok(result.integrity);
  assert.equal(result.integrity.summary.conflicts, result.integrity.conflicts.length);
  assert.equal(result.integrity.coverage.length, 13);
  assert.ok(result.integrity.impacts.length > 0);
});

test("opposite explicit directions create a conflict with both exact source spans", () => {
  const source = "Build a website with login, but do not include login.";
  const requirements = [
    { id: "r1", status: "Confirmed", category: "Feature", statement: "login", evidence: "with login", start: source.indexOf("with login"), end: source.indexOf("with login") + 10, polarity: "positive", isDeliverable: true },
    { id: "r2", status: "Confirmed", category: "Feature", statement: "do not include login.", evidence: "do not include login.", start: source.indexOf("do not include login."), end: source.indexOf("do not include login.") + "do not include login.".length, polarity: "negative", isDeliverable: false }
  ];
  const result = deriveScopeIntegrity(requirements, []);
  const conflict = result.conflicts.find((item) => item.id === "conflict-authentication");
  assert.ok(conflict);
  assert.equal(conflict.evidence.length, 2);
  assert.equal(source.slice(conflict.evidence[0].start, conflict.evidence[0].end), conflict.evidence[0].quote);
  assert.equal(source.slice(conflict.evidence[1].start, conflict.evidence[1].end), conflict.evidence[1].quote);
});

test("an exclusion by itself does not create a conflict", () => {
  const result = analyseWithRules("Build a simple website without user login.");
  assert.equal(result.integrity.conflicts.length, 0);
});

test("open decisions receive transparent impact areas without estimating cost or duration", () => {
  const result = analyseWithRules("Build a website. Launch next month.");
  const timeline = result.integrity.impacts.find((item) => /timeline|launch/i.test(item.title));
  assert.ok(timeline);
  assert.ok(timeline.impactAreas.includes("Schedule"));
  assert.match(timeline.explanation, /not a cost or timeline estimate/i);
});

test("coverage distinguishes addressed, needs clarification and not mentioned", () => {
  const result = analyseWithRules("Build a website for our accounting firm with a contact form. Make it modern.");
  const objective = result.integrity.coverage.find((item) => item.id === "objective");
  const design = result.integrity.coverage.find((item) => item.id === "design");
  const security = result.integrity.coverage.find((item) => item.id === "security");
  assert.equal(objective.state, "Addressed in request");
  assert.equal(design.state, "Needs clarification");
  assert.equal(security.state, "Not mentioned");
});

test("not-applicable missing decisions are excluded from impact exposure", () => {
  const result = buildResult("Build a website", {
    mode: "rules",
    requirements: [],
    missingDecisions: [{ id: "m1", field: "Budget", category: "Commercial", explanation: "No budget stated", priority: "High", question: "What is the budget?", status: "Missing", notApplicable: true }]
  });
  assert.equal(result.integrity.impacts.some((item) => item.linkedId === "m1"), false);
});

test("conflicts are never silently converted into a resolved direction", () => {
  const result = analyseWithRules("Include payments in the online store. Do not include payments.");
  const conflict = result.integrity.conflicts.find((item) => item.id === "conflict-payments");
  assert.ok(conflict);
  assert.match(conflict.question, /included or excluded/i);
});

test("detected conflicts also become high-priority client clarification questions", () => {
  const result = analyseWithRules("Include payments in the online store. Do not include payments.");
  const conflict = result.integrity.conflicts[0];
  assert.ok(conflict);
  assert.ok(result.questions.some((item) => item.linkedId === conflict.id && item.priority === "High"));
});

test("coverage and impact map contain only traceable links to requirements or missing decisions", () => {
  const result = analyseWithRules(demo);
  const requirementIds = new Set(result.requirements.map((item) => item.id));
  const decisionIds = new Set(result.missingDecisions.map((item) => item.id));
  for (const dimension of result.integrity.coverage) {
    assert.ok(dimension.linkedRequirementIds.every((id) => requirementIds.has(id)));
    assert.ok(dimension.linkedDecisionIds.every((id) => decisionIds.has(id)));
  }
  for (const impact of result.integrity.impacts) {
    assert.ok(impact.linkedType === "requirement" ? requirementIds.has(impact.linkedId) : decisionIds.has(impact.linkedId));
  }
});
