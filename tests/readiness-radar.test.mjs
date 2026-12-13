import test from "node:test";
import assert from "node:assert/strict";
import { deriveBuildReadiness } from "../src/lib/readiness-radar.mjs";

function dimension(result, id) {
  const item = result.dimensions.find((entry) => entry.id === id);
  assert.ok(item, `Expected readiness dimension ${id}`);
  return item;
}

test("digital request receives all ten readiness dimensions", () => {
  const result = deriveBuildReadiness("Build a website for our business.");
  assert.equal(result.dimensions.length, 10);
  assert.equal(result.summary.notApplicable, 1);
});

test("non-digital request does not receive irrelevant technical blockers", () => {
  const result = deriveBuildReadiness("Write a two-page research summary about urban gardening.");
  assert.equal(result.summary.notApplicable, 10);
  assert.equal(result.summary.highPriorityOpen, 0);
});

test("explicit framework and platform choices are traceably addressed", () => {
  const source = "Build a mobile app for Android using Flutter.";
  const result = deriveBuildReadiness(source);
  const item = dimension(result, "architecture-platform");
  assert.equal(item.state, "Addressed in request");
  assert.ok(item.evidence.some((entry) => source.slice(entry.start, entry.end) === entry.quote));
});

test("generic platform mention remains a clarification rather than a complete architecture", () => {
  const result = deriveBuildReadiness("Build a modern website for our company.");
  assert.equal(dimension(result, "architecture-platform").state, "Needs clarification");
});

test("named security controls are addressed but are not treated as a security certification", () => {
  const result = deriveBuildReadiness("Build a web app with MFA, role-based access and encryption at rest.");
  const item = dimension(result, "security-access");
  assert.equal(item.state, "Addressed in request");
  assert.match(item.explanation, /not proof that the complete technical design or control set is sufficient/i);
});

test("generic security wording needs clarification", () => {
  const result = deriveBuildReadiness("Build a secure website for a small business.");
  assert.equal(dimension(result, "security-access").state, "Needs clarification");
});

test("data retention requirement is surfaced with exact source evidence", () => {
  const source = "Build a portal that retains customer data for 30 days.";
  const result = deriveBuildReadiness(source);
  const item = dimension(result, "data-privacy-lifecycle");
  assert.equal(item.state, "Addressed in request");
  assert.ok(item.evidence.some((entry) => source.slice(entry.start, entry.end) === entry.quote));
});

test("a vague integration mention needs clarification; a named integration is addressed", () => {
  const vague = deriveBuildReadiness("Build a website with integrations.");
  const named = deriveBuildReadiness("Build a website and integrate with Razorpay.");
  assert.equal(dimension(vague, "integrations-dependencies").state, "Needs clarification");
  assert.equal(dimension(named, "integrations-dependencies").state, "Addressed in request");
});

test("vague speed language never becomes a confirmed performance target", () => {
  const result = deriveBuildReadiness("Build a web app that loads quickly.");
  const item = dimension(result, "performance-scale");
  assert.equal(item.state, "Needs clarification");
  assert.match(item.question, /measurable response-time/i);
});

test("measurable response-time targets are addressed", () => {
  const result = deriveBuildReadiness("Build a web app with a response time under 200 ms.");
  assert.equal(dimension(result, "performance-scale").state, "Addressed in request");
});

test("deployment and operations mentions retain source quotations", () => {
  const source = "Deploy the website to Vercel and configure CI/CD.";
  const result = deriveBuildReadiness(source);
  const item = dimension(result, "deployment-operations");
  assert.equal(item.state, "Addressed in request");
  assert.ok(item.evidence.every((entry) => source.slice(entry.start, entry.end) === entry.quote));
});

test("AI governance is not applicable to a non-AI software request", () => {
  const result = deriveBuildReadiness("Build a website with a contact form.");
  assert.equal(dimension(result, "ai-governance").state, "Not applicable");
});

test("AI projects without oversight provisions raise an explicit review question", () => {
  const result = deriveBuildReadiness("Build an AI chatbot for customer support.");
  const item = dimension(result, "ai-governance");
  assert.equal(item.state, "Needs clarification");
  assert.match(item.question, /human approval/i);
});

test("AI human-review and model-evaluation controls are recognised", () => {
  const result = deriveBuildReadiness("Build an AI assistant with human review, model evaluation and prompt injection testing.");
  assert.equal(dimension(result, "ai-governance").state, "Addressed in request");
});

test("readiness output never invents quotations for absent dimensions", () => {
  const result = deriveBuildReadiness("Build a website for a local business.");
  for (const item of result.dimensions) {
    for (const evidence of item.evidence) {
      assert.equal("quote" in evidence, true);
      assert.ok(evidence.quote.length > 0);
      assert.ok(evidence.start >= 0 && evidence.end > evidence.start);
    }
  }
  assert.ok(result.dimensions.some((item) => item.state === "Not mentioned" && item.evidence.length === 0));
});

test("summary counts reconcile to the total dimensions", () => {
  const result = deriveBuildReadiness("Build an AI mobile app for Android using Kotlin.");
  const total = Object.values(result.summary).slice(0, 4).reduce((sum, value) => sum + value, 0);
  assert.equal(total, result.dimensions.length);
});

test("an AI chatbot is treated as a digital system for engineering readiness dimensions", () => {
  const result = deriveBuildReadiness("Build an AI chatbot for customer support.");
  assert.notEqual(dimension(result, "security-access").state, "Not applicable");
  assert.notEqual(dimension(result, "architecture-platform").state, "Not applicable");
});

test("generic integration wording is not falsely treated as a named provider integration", () => {
  const result = deriveBuildReadiness("Build a website and integrate with our existing system.");
  assert.equal(dimension(result, "integrations-dependencies").state, "Needs clarification");
});


test("ordinary prose containing the word use does not establish an architecture choice", () => {
  const result = deriveBuildReadiness("Users can use the website from a mobile device.");
  assert.equal(dimension(result, "architecture-platform").state, "Needs clarification");
});

test("explicitly named frameworks and languages establish a concrete platform signal", () => {
  const source = "Use Next.js, React and TypeScript for the web application.";
  const result = deriveBuildReadiness(source);
  const item = dimension(result, "architecture-platform");
  assert.equal(item.state, "Addressed in request");
  assert.ok(item.evidence.some((entry) => source.slice(entry.start, entry.end) === entry.quote));
  const labelled = deriveBuildReadiness("Build a website. Framework: Next.js.");
  assert.equal(dimension(labelled, "architecture-platform").state, "Addressed in request");
});

test("generic must-pass language does not falsely establish a defined testing strategy", () => {
  const result = deriveBuildReadiness("Build a website that must pass before launch.");
  assert.equal(dimension(result, "verification-acceptance").state, "Not mentioned");
});


test("all readiness impact areas use the shared domain impact vocabulary", () => {
  const allowed = new Set([
    "Scope", "Cost", "Schedule", "Architecture", "Security and privacy", "Quality",
    "Acceptance", "UX and accessibility", "Dependencies", "Responsibilities",
    "Compliance review", "Operations"
  ]);
  const result = deriveBuildReadiness("Build an AI website with login, a 200 ms response target and Vercel deployment.");
  for (const item of result.dimensions) {
    for (const area of item.impactAreas) assert.ok(allowed.has(area), `${item.id} contains unknown impact area ${area}`);
  }
});
