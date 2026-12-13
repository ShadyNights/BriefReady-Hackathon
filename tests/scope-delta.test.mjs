import test from "node:test";
import assert from "node:assert/strict";
import { compareScopeSnapshots, serializeScopeDelta } from "../src/lib/scope-delta.mjs";
import { analyseWithRules, buildResult } from "../src/lib/core.mjs";

function item(source, evidence, options = {}) {
  const start = source.indexOf(evidence);
  assert.notEqual(start, -1, `Evidence not found in source: ${evidence}`);
  return {
    id: options.id || `req-${start}`,
    status: options.status || "Confirmed",
    category: options.category || "Feature",
    statement: options.statement || evidence,
    evidence,
    start,
    end: start + evidence.length,
    rationale: "Test evidence",
    isDeliverable: options.isDeliverable ?? true,
    polarity: options.polarity || "positive"
  };
}

function snapshot(source, requirements) { return { originalRequest: source, requirements }; }

test("identical source-backed requirements are reported as restated", () => {
  const before = "The website must include a contact form.";
  const after = "The website must include a contact form and search.";
  const report = compareScopeSnapshots(snapshot(before, [item(before, "contact form")]), snapshot(after, [item(after, "contact form"), item(after, "search")]));
  assert.equal(report.summary.retained, 1);
  assert.equal(report.summary.added, 1);
  assert.equal(report.entries.find((entry) => entry.status === "retained").baselineEvidence.quote, "contact form");
});

test("a positive requirement reversed to an explicit exclusion is a conflict", () => {
  const before = "The customer can log in to the portal.";
  const after = "The portal must not support customer login.";
  const report = compareScopeSnapshots(
    snapshot(before, [item(before, "customer can log in", { category: "Feature", polarity: "positive" })]),
    snapshot(after, [item(after, "must not support customer login", { category: "Feature", polarity: "negative" })])
  );
  assert.equal(report.summary.conflicts, 1);
  assert.equal(report.entries[0].status, "conflict");
  assert.ok(report.entries[0].baselineEvidence);
  assert.ok(report.entries[0].revisedEvidence);
});

test("a baseline requirement omitted from the follow-up is not called removed", () => {
  const before = "The website includes product pages and a contact form.";
  const after = "The website includes a contact form.";
  const report = compareScopeSnapshots(
    snapshot(before, [item(before, "product pages", { category: "Deliverable" }), item(before, "contact form")]),
    snapshot(after, [item(after, "contact form")])
  );
  assert.equal(report.summary.notRestated, 1);
  const omitted = report.entries.find((entry) => entry.status === "not-restated");
  assert.match(omitted.label, /Not restated/);
  assert.match(omitted.rationale, /not evidence.*removed|not.*removed/i);
  assert.doesNotMatch(omitted.label, /removed/i);
});

test("a changed numeric or measurable constraint is flagged for review", () => {
  const before = "The API response time must remain under 200 ms.";
  const after = "The API response time must remain under 100 ms.";
  const report = compareScopeSnapshots(
    snapshot(before, [item(before, "response time must remain under 200 ms", { category: "Constraint" })]),
    snapshot(after, [item(after, "response time must remain under 100 ms", { category: "Constraint" })])
  );
  assert.equal(report.summary.changed, 1);
  assert.equal(report.entries[0].status, "changed");
});

test("conditional polarity change is not silently treated as retained", () => {
  const before = "Include analytics.";
  const after = "If time permits, include analytics.";
  const report = compareScopeSnapshots(
    snapshot(before, [item(before, "analytics", { polarity: "positive" })]),
    snapshot(after, [item(after, "If time permits, include analytics", { polarity: "conditional", status: "Unclear" })])
  );
  assert.equal(report.summary.changed, 1);
});

test("unmatched updated requirements are identified as additions, not approved scope", () => {
  const before = "Build a website with a contact form.";
  const after = "Build a website with a contact form and customer search.";
  const report = compareScopeSnapshots(
    snapshot(before, [item(before, "contact form")]),
    snapshot(after, [item(after, "contact form"), item(after, "customer search")])
  );
  const added = report.entries.find((entry) => entry.status === "added");
  assert.ok(added);
  assert.match(added.rationale, /Review whether it is an addition/);
});

test("repeated requirements are matched one-to-one", () => {
  const before = "The app needs email notifications. It also needs email notifications.";
  const after = "The app needs email notifications. It also needs email notifications.";
  const baselineItems = [
    item(before, "email notifications", { id: "b1" }),
    item(before, "email notifications", { id: "b2" })
  ];
  baselineItems[1].start = before.lastIndexOf("email notifications");
  baselineItems[1].end = baselineItems[1].start + baselineItems[1].evidence.length;
  const revisedItems = [
    item(after, "email notifications", { id: "r1" }),
    item(after, "email notifications", { id: "r2" })
  ];
  revisedItems[1].start = after.lastIndexOf("email notifications");
  revisedItems[1].end = revisedItems[1].start + revisedItems[1].evidence.length;
  const report = compareScopeSnapshots(snapshot(before, baselineItems), snapshot(after, revisedItems));
  assert.equal(report.summary.retained, 2);
  assert.equal(report.summary.added, 0);
  assert.equal(report.summary.notRestated, 0);
});

test("invalid evidence spans are never included in the report", () => {
  const before = "Build a website with a contact form.";
  const after = "Build a website with a contact form.";
  const invalid = { ...item(before, "contact form"), evidence: "payments", end: 8 };
  const report = compareScopeSnapshots(snapshot(before, [invalid]), snapshot(after, [item(after, "contact form")]));
  assert.equal(report.summary.notRestated, 0);
  assert.equal(report.summary.added, 1);
});

test("evidence offsets remain valid against both source snapshots", () => {
  const before = "Build a website with product pages.";
  const after = "Build a website with product pages and search.";
  const report = compareScopeSnapshots(snapshot(before, [item(before, "product pages", { category: "Deliverable" })]), snapshot(after, [item(after, "product pages", { category: "Deliverable" }), item(after, "search")]));
  for (const entry of report.entries) {
    if (entry.baselineEvidence) assert.equal(before.slice(entry.baselineEvidence.start, entry.baselineEvidence.end), entry.baselineEvidence.quote);
    if (entry.revisedEvidence) assert.equal(after.slice(entry.revisedEvidence.start, entry.revisedEvidence.end), entry.revisedEvidence.quote);
  }
});

test("summary counts reconcile and output serializer labels the non-removal rule", () => {
  const before = "Build a website with product pages.";
  const after = "Build a website with contact form.";
  const report = compareScopeSnapshots(snapshot(before, [item(before, "product pages", { category: "Deliverable" })]), snapshot(after, [item(after, "contact form")]));
  const counted = report.summary.retained + report.summary.changed + report.summary.conflicts + report.summary.added + report.summary.notRestated;
  assert.equal(counted, report.entries.length);
  const text = serializeScopeDelta(report);
  assert.match(text, /NOT RESTATED — NOT PROOF OF REMOVAL/);
  assert.match(text, /not automatically removed/i);
});

test("comparison rejects empty baselines and empty updates", () => {
  assert.throws(() => compareScopeSnapshots(snapshot(" ", []), snapshot("Updated request", [])), /baseline/i);
  assert.throws(() => compareScopeSnapshots(snapshot("Original request", []), snapshot(" ", [])), /revised/i);
});

test("nested positive and negative evidence spans do not create duplicate change entries", () => {
  const before = "Build a website for our clothing business with product pages and customer login.";
  const after = "Keep the product pages, but do not include customer login. Add a customer search feature.";
  const oldRequirements = [
    item(before, "customer login", { id: "old-customer-login", category: "Feature", polarity: "positive" })
  ];
  const newRequirements = [
    item(after, "login", { id: "new-login", category: "Feature", polarity: "negative" }),
    item(after, "customer login", { id: "new-customer-login", category: "Feature", polarity: "negative" })
  ];
  newRequirements[0].start = after.indexOf("login");
  newRequirements[0].end = newRequirements[0].start + 5;
  const report = compareScopeSnapshots(snapshot(before, oldRequirements), snapshot(after, newRequirements));
  assert.equal(report.summary.conflicts, 1);
  assert.equal(report.summary.added, 0);
});


test("rule-analyser snapshots preserve an explicit reversal, a new item and a restated item end to end", () => {
  const baselineText = "Build a website for our clothing business with product pages and customer login.";
  const revisedText = "Keep the product pages, but do not include customer login. Add a customer search feature.";
  const baseline = buildResult(baselineText, analyseWithRules(baselineText));
  const revised = buildResult(revisedText, analyseWithRules(revisedText));
  const report = compareScopeSnapshots(baseline, revised);
  assert.equal(report.summary.conflicts, 1);
  assert.equal(report.summary.retained, 1);
  assert.equal(report.summary.added, 1);
  assert.ok(report.summary.notRestated >= 1);
  const conflict = report.entries.find((entry) => entry.status === "conflict");
  assert.equal(baselineText.slice(conflict.baselineEvidence.start, conflict.baselineEvidence.end), conflict.baselineEvidence.quote);
  assert.equal(revisedText.slice(conflict.revisedEvidence.start, conflict.revisedEvidence.end), conflict.revisedEvidence.quote);
});


test("malformed requirement records with unsupported status are excluded from comparison", () => {
  const source = "Build a website with a contact form.";
  const invalid = { ...item(source, "contact form"), status: "Missing" };
  const report = compareScopeSnapshots(snapshot(source, [invalid]), snapshot(source, [item(source, "contact form")]));
  assert.equal(report.summary.retained, 0);
  assert.equal(report.summary.added, 1);
});

test("malformed requirement records with unsupported polarity are excluded", () => {
  const source = "Build a website with a contact form.";
  const invalid = { ...item(source, "contact form"), polarity: "approved" };
  const report = compareScopeSnapshots(snapshot(source, [invalid]), snapshot(source, [item(source, "contact form")]));
  assert.equal(report.summary.retained, 0);
  assert.equal(report.summary.added, 1);
});
