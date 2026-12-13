import test from "node:test";
import assert from "node:assert/strict";
import {
  analyseWithRules,
  validateModelPayload,
  isEvidenceValid,
  buildResult,
  getDemoRequest
} from "../src/lib/core.mjs";

const demo = getDemoRequest();

test("demo request yields Confirmed, Unclear and Missing classifications", () => {
  const result = analyseWithRules(demo);
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "website for my clothing business"));
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "product pages"));
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "admin panel"));
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence === "modern"));
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence === "quickly"));
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence === "next month"));
  assert.ok(result.missingDecisions.some((item) => item.field === "Admin panel capabilities"));
  assert.ok(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"));
});

test("every Confirmed and Unclear demo item carries a valid exact source span", () => {
  const result = analyseWithRules(demo);
  for (const item of result.requirements) {
    assert.ok(isEvidenceValid(demo, item), `${item.status} evidence should match at the exact source offset: ${item.evidence}`);
    assert.equal(demo.slice(item.start, item.end), item.evidence);
  }
});

test("Missing decisions are not converted into confirmed deliverables", () => {
  const result = analyseWithRules(demo);
  const deliverables = result.checklist.confirmedDeliverables.map((item) => item.text.toLowerCase());
  assert.equal(deliverables.some((text) => text.includes("checkout")), false);
  assert.equal(deliverables.some((text) => text.includes("payment")), false);
  assert.ok(result.checklist.clarificationTasks.some((item) => item.text.includes("payment")));
});

test("relative dates stay Unclear and are never converted into calendar dates", () => {
  const result = analyseWithRules("Launch the web application next month.");
  const relative = result.requirements.find((item) => item.evidence.toLowerCase() === "next month");
  assert.ok(relative);
  assert.equal(relative.status, "Unclear");
  assert.equal(result.brief.timelineAndConstraints.includes("next month"), false);
});

test("missing category is an omission without fabricated evidence", () => {
  const result = analyseWithRules("Create a website for our company.");
  const missing = result.missingDecisions.find((item) => item.field === "Acceptance criteria and definition of done");
  assert.ok(missing);
  assert.equal(Object.hasOwn(missing, "evidence"), false);
});

test("model output with quote not found in source is rejected", () => {
  assert.throws(() => validateModelPayload("Build a website", {
    requirements: [{ status: "Confirmed", category: "Deliverable", statement: "Build a mobile app", evidence: "Build a mobile app", rationale: "Explicit", isDeliverable: true }],
    missingDecisions: []
  }), /exactly match/);
});

test("model output cannot paraphrase a quote and claim evidence-backed status", () => {
  assert.throws(() => validateModelPayload("Build a website", {
    requirements: [{ status: "Confirmed", category: "Deliverable", statement: "Create a website", evidence: "Build a website", rationale: "Explicit", isDeliverable: true }],
    missingDecisions: []
  }), /exact source quotation/);
});

test("valid model response is normalized with server-computed offsets", () => {
  const source = "Build a website with a contact form.";
  const result = validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Deliverable", statement: "website", evidence: "website", rationale: "Named explicitly.", isDeliverable: true }],
    missingDecisions: [{ field: "Acceptance criteria", category: "Acceptance", explanation: "No approval conditions are stated.", priority: "Medium", question: "How will the work be approved?" }]
  });
  assert.equal(result.mode, "ai");
  assert.equal(result.requirements[0].start, source.indexOf("website"));
  assert.equal(result.requirements[0].end, source.indexOf("website") + "website".length);
  assert.ok(result.questions.some((item) => item.question === "How will the work be approved?"));
});

test("deliverables and clarification tasks remain separate", () => {
  const result = analyseWithRules(demo);
  assert.ok(result.checklist.confirmedDeliverables.length >= 2);
  assert.ok(result.checklist.clarificationTasks.length > 0);
  assert.ok(result.checklist.clarificationTasks.every((item) => item.text.startsWith("Clarify") || item.text.includes(":")));
});

test("short non-digital requests do not receive irrelevant e-commerce or page-count assumptions", () => {
  const result = analyseWithRules("Please prepare a short speech for the annual meeting.");
  assert.equal(result.missingDecisions.some((item) => item.field === "Page count and page list"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"), false);
});

test("source input is preserved byte-for-byte in the generated result", () => {
  const source = "  Make a clean, modern landing page.  ";
  const result = analyseWithRules(source);
  assert.equal(result.originalRequest, source);
});

test("brief contains To be confirmed when a field is not explicitly confirmed", () => {
  const result = analyseWithRules(demo);
  assert.ok(result.brief.acceptanceCriteria.includes("To be confirmed"));
  assert.ok(result.brief.responsibilities.includes("To be confirmed"));
});

test("generated questions are ranked by priority", () => {
  const result = analyseWithRules(demo);
  const order = { High: 0, Medium: 1, Low: 2 };
  for (let index = 1; index < result.questions.length; index += 1) {
    assert.ok(order[result.questions[index - 1].priority] <= order[result.questions[index].priority]);
  }
});

test("building an empty result remains structurally valid", () => {
  const result = buildResult("Request with no machine-readable detail", { requirements: [], missingDecisions: [], mode: "rules" });
  assert.equal(result.requirements.length, 0);
  assert.equal(result.checklist.confirmedDeliverables.length, 0);
  assert.ok(Array.isArray(result.questions));
});

test("relative-date wording is never accidentally extracted as a Confirmed requirement", () => {
  const result = analyseWithRules(demo);
  assert.equal(result.requirements.some((item) => item.status === "Confirmed" && /launched next month/i.test(item.evidence)), false);
  assert.equal(result.brief.confirmedScope.some((item) => /launched next month/i.test(item)), false);
});

test("duplicate clarification questions are removed", () => {
  const result = analyseWithRules(demo);
  const normalized = result.questions.map((item) => item.question.toLowerCase());
  assert.equal(new Set(normalized).size, normalized.length);
});


test("page list and page quantity remain missing when only product pages are mentioned", () => {
  const result = analyseWithRules("Build a website with product pages.");
  assert.ok(result.missingDecisions.some((item) => item.field === "Page count and page list"));
});

test("weekday deadlines without a date anchor are marked Unclear", () => {
  const result = analyseWithRules("Build a landing page and have it ready by Friday.");
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence.toLowerCase() === "by friday"));
  assert.equal(result.requirements.some((item) => item.status === "Confirmed" && /friday/i.test(item.evidence)), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Exact timeline and launch date"), false);
});


test("explicit negative requirements are preserved as exclusions, never deliverables", () => {
  const source = "Create a website with no login, no online payments, and no admin panel.";
  const result = analyseWithRules(source);
  const exclusions = result.requirements.filter((item) => item.polarity === "negative");
  assert.ok(exclusions.some((item) => /no login/i.test(item.evidence)));
  assert.ok(exclusions.some((item) => /no online payments/i.test(item.evidence)));
  assert.ok(exclusions.some((item) => /no admin panel/i.test(item.evidence)));
  assert.ok(exclusions.every((item) => item.status === "Confirmed" && item.isDeliverable === false));
  assert.equal(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Admin panel capabilities"), false);
  assert.ok(result.brief.confirmedScope.some((item) => item.startsWith("Excluded / prohibited:")));
});

test("data-retention exclusions are recognised without inventing commerce requirements", () => {
  const source = "I need a mobile app for nurses. It must not store patient data.";
  const result = analyseWithRules(source);
  const privacyConstraint = result.requirements.find((item) => /must not store patient data/i.test(item.evidence));
  assert.ok(privacyConstraint);
  assert.equal(privacyConstraint.polarity, "negative");
  assert.equal(privacyConstraint.category, "Constraint");
  assert.equal(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"), false);
});

test("technology constraints preserve both exclusions and explicit choices", () => {
  const source = "Build a mobile app. Do not use React; use Flutter.";
  const result = analyseWithRules(source);
  const react = result.requirements.find((item) => item.evidence === "Do not use React");
  const flutter = result.requirements.find((item) => item.evidence === "use Flutter");
  assert.ok(react);
  assert.equal(react.polarity, "negative");
  assert.equal(react.isDeliverable, false);
  assert.ok(flutter);
  assert.equal(flutter.polarity, "positive");
  assert.ok(result.brief.timelineAndConstraints.some((item) => item.includes("Flutter")));
});

test("currency amounts retain grouping separators and decimals", () => {
  const source = "Build a website for our company with a budget of ₹50,000.50.";
  const result = analyseWithRules(source);
  assert.ok(result.requirements.some((item) => item.evidence === "₹50,000.50"));
});

test("ISO launch dates are extracted as complete source spans", () => {
  const source = "Build a website for my company and launch by 2027-01-20.";
  const result = analyseWithRules(source);
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "by 2027-01-20" && item.category === "Timeline"));
});

test("an AI model cannot turn a negated source phrase into a deliverable", () => {
  const source = "Create a site with no login.";
  const result = validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Feature", statement: "login", evidence: "login", rationale: "The source mentions login.", isDeliverable: true }],
    missingDecisions: []
  });
  assert.equal(result.requirements[0].polarity, "negative");
  assert.equal(result.requirements[0].isDeliverable, false);
  assert.ok(result.brief.confirmedScope.some((item) => item.startsWith("Excluded / prohibited:")));
});

test("evidence validation checks the supplied span rather than only the first duplicate occurrence", () => {
  const source = "The client said modern, then repeated modern.";
  const secondStart = source.lastIndexOf("modern");
  assert.equal(isEvidenceValid(source, { evidence: "modern", start: secondStart, end: secondStart + 6 }), true);
});

test("currency and technical constraints do not become deliverables", () => {
  const source = "Build a website. Use Flutter. The budget is INR 50,000.";
  const result = analyseWithRules(source);
  assert.equal(result.checklist.confirmedDeliverables.some((item) => /Flutter|50,000/i.test(item.text)), false);
});

test("Indian currency grouping is preserved without truncation", () => {
  const source = "Create a website with a budget of ₹1,00,000.";
  const result = analyseWithRules(source);
  assert.ok(result.requirements.some((item) => item.evidence === "₹1,00,000"));
});

test("date without a year remains Unclear rather than confirmed", () => {
  const result = analyseWithRules("Build a website and launch by 20 January.");
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence === "by 20 January"));
  assert.equal(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "by 20 January"), false);
});

test("ambiguous numeric dates remain Unclear", () => {
  const result = analyseWithRules("Build a website and launch by 01/02/2027.");
  assert.ok(result.requirements.some((item) => item.status === "Unclear" && item.evidence === "by 01/02/2027"));
});

test("digital projects surface relevant audience, integration and operations decisions", () => {
  const result = analyseWithRules("Build a website for my clothing business with product pages.");
  const fields = result.missingDecisions.map((item) => item.field);
  assert.ok(fields.includes("Target users and audience"));
  assert.ok(fields.includes("External integrations and data sources"));
  assert.ok(fields.includes("Hosting, deployment and domain ownership"));
  assert.ok(fields.includes("Post-launch support and maintenance"));
});

test("an explicit budget does not remain flagged as missing", () => {
  const result = analyseWithRules("Build a website for our company with a budget of ₹50,000.");
  assert.equal(result.missingDecisions.some((item) => item.field === "Budget and commercial constraints"), false);
});

test("explicit audience and integration details suppress corresponding missing decisions", () => {
  const result = analyseWithRules("Build a mobile app for nurses and patients. Integrate with the hospital FHIR API.");
  assert.equal(result.missingDecisions.some((item) => item.field === "Target users and audience"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "External integrations and data sources"), false);
});

test("non-digital writing tasks do not receive digital-product omissions", () => {
  const result = analyseWithRules("Prepare a short speech for the annual meeting.");
  assert.equal(result.missingDecisions.some((item) => item.field === "Target users and audience"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Hosting, deployment and domain ownership"), false);
});


test("conditional requirements are kept out of confirmed scope and deliverables", () => {
  const source = "Build a website. If time permits, include analytics.";
  const result = analyseWithRules(source);
  const analytics = result.requirements.find((item) => item.evidence === "analytics");
  assert.ok(analytics);
  assert.equal(analytics.polarity, "conditional");
  assert.equal(analytics.status, "Unclear");
  assert.equal(analytics.isDeliverable, false);
  assert.equal(result.checklist.confirmedDeliverables.some((item) => /analytics/i.test(item.text)), false);
  assert.ok(result.checklist.clarificationTasks.some((item) => /conditional requirement/i.test(item.text)));
});

test("model evidence repeated in positive and negative contexts is rejected as ambiguous", () => {
  const source = "Use React for the prototype, but do not use React in production.";
  assert.throws(() => validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Constraint", statement: "React", evidence: "React", rationale: "The request mentions React.", isDeliverable: false }],
    missingDecisions: []
  }), /conflicting contexts/i);
});

test("AI conditional requirements are downgraded to Unclear and excluded from scope", () => {
  const source = "Build a website. If time permits, include analytics.";
  const result = validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Feature", statement: "If time permits, include analytics", evidence: "If time permits, include analytics", rationale: "The request mentions analytics.", isDeliverable: true }],
    missingDecisions: []
  });
  const conditional = result.requirements[0];
  assert.equal(conditional.polarity, "conditional");
  assert.equal(conditional.status, "Unclear");
  assert.equal(conditional.isDeliverable, false);
  assert.equal(result.checklist.confirmedDeliverables.some((item) => /analytics/i.test(item.text)), false);
  assert.ok(result.checklist.clarificationTasks.some((item) => /conditional requirement/i.test(item.text)));
});

test("common negative phrasings such as doesn't include and does not require remain exclusions", () => {
  const source = "The website doesn't include login and does not require online payments.";
  const result = analyseWithRules(source);
  assert.ok(result.requirements.some((item) => item.polarity === "negative" && /doesn't include login/i.test(item.evidence)));
  assert.ok(result.requirements.some((item) => item.polarity === "negative" && /does not require online payments/i.test(item.evidence)));
  assert.equal(result.checklist.confirmedDeliverables.some((item) => /login|payment/i.test(item.text)), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"), false);
});


test("explicitly excluded admin functionality is not reported as an unresolved admin decision", () => {
  const result = analyseWithRules("Build a website. The website does not require an admin panel.");
  assert.ok(result.requirements.some((item) => item.polarity === "negative" && /does not require an admin panel/i.test(item.evidence)));
  assert.equal(result.missingDecisions.some((item) => item.field === "Admin panel capabilities"), false);
});

test("generic app requests preserve the product deliverable and explicit patient-notice capability", () => {
  const result = analyseWithRules("Build an app for nurses. It should show patient notices.");
  assert.ok(result.requirements.some((item) => item.category === "Deliverable" && item.evidence === "app" && item.isDeliverable));
  assert.ok(result.requirements.some((item) => item.category === "Feature" && item.evidence === "show patient notices" && item.isDeliverable));
  assert.ok(result.checklist.confirmedDeliverables.some((item) => item.text === "show patient notices"));
});

test("role-based capabilities preserve the actor and action as separate confirmed deliverables", () => {
  const result = analyseWithRules("Teachers can upload assignments. Parents should view notices.");
  assert.ok(result.requirements.some((item) => item.evidence === "Teachers can upload assignments" && item.status === "Confirmed"));
  assert.ok(result.requirements.some((item) => item.evidence === "Parents should view notices" && item.status === "Confirmed"));
  assert.ok(result.checklist.confirmedDeliverables.some((item) => item.text === "Teachers can upload assignments"));
  assert.ok(result.checklist.confirmedDeliverables.some((item) => item.text === "Parents should view notices"));
});

test("page quantity is confirmed while an unspecified page list remains Missing", () => {
  const result = analyseWithRules("Build a website with 5 pages.");
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "5 pages"));
  assert.ok(result.missingDecisions.some((item) => item.field === "Page list"));
  assert.equal(result.missingDecisions.some((item) => item.field === "Page count and page list"), false);
});

test("enumerated page names are preserved together and suppress the page-list Missing decision", () => {
  const result = analyseWithRules("Build a website with Home, About, Services and Contact pages.");
  assert.ok(result.requirements.some((item) => item.evidence === "Home, About, Services and Contact pages"));
  assert.equal(result.missingDecisions.some((item) => item.field === "Page list" || item.field === "Page count and page list"), false);
});

test("commerce-specific details are extracted independently without false Missing decisions", () => {
  const source = "Build a Shopify store for our clothing brand with 300 products, shipping integration, GST invoices and Razorpay payments. Budget ₹1,50,000.";
  const result = analyseWithRules(source);
  for (const evidence of ["Shopify store", "shipping integration", "GST invoices", "Razorpay payments", "300 products", "₹1,50,000"]) {
    assert.ok(result.requirements.some((item) => item.evidence === evidence), `Expected exact evidence: ${evidence}`);
  }
  assert.equal(result.missingDecisions.some((item) => item.field === "Online purchase and payment flow"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "External integrations and data sources"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Budget and commercial constraints"), false);
});

test("multiple explicitly labelled dates are extracted independently", () => {
  const result = analyseWithRules("Build a website. Deadline 2027-01-20 and launch date 2027-02-15.");
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "Deadline 2027-01-20"));
  assert.ok(result.requirements.some((item) => item.status === "Confirmed" && item.evidence === "launch date 2027-02-15"));
});

test("invalid calendar dates and month-only deadlines remain Unclear", () => {
  const invalid = analyseWithRules("Build a website. Deadline 2027-02-30.");
  assert.ok(invalid.requirements.some((item) => item.status === "Unclear" && item.evidence === "Deadline 2027-02-30"));
  const monthOnly = analyseWithRules("Build a website. Launch date January 2027.");
  assert.ok(monthOnly.requirements.some((item) => item.status === "Unclear" && item.evidence === "Launch date January 2027"));
});

test("AI Missing decisions already answered in source are filtered out", () => {
  const source = "Build a website for our company. Budget ₹50,000. Deadline 2027-01-20.";
  const result = validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Deliverable", statement: "website", evidence: "website", rationale: "The site is explicit.", isDeliverable: true }],
    missingDecisions: [
      { field: "Budget and commercial constraints", category: "Constraint", explanation: "No budget is specified.", priority: "Medium", question: "What is the budget?" },
      { field: "Exact timeline and launch date", category: "Timeline", explanation: "No date is specified.", priority: "High", question: "When should it launch?" },
      { field: "Admin panel capabilities", category: "Feature", explanation: "No admin panel is specified.", priority: "High", question: "What must the admin panel do?" }
    ]
  });
  assert.equal(result.missingDecisions.some((item) => item.field === "Budget and commercial constraints"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Exact timeline and launch date"), false);
  assert.equal(result.missingDecisions.some((item) => item.field === "Admin panel capabilities"), false);
});

test("AI page quantity omission is corrected to a missing page list", () => {
  const source = "Build a website with 5 pages.";
  const result = validateModelPayload(source, {
    requirements: [{ status: "Confirmed", category: "Deliverable", statement: "5 pages", evidence: "5 pages", rationale: "A page quantity is specified.", isDeliverable: true }],
    missingDecisions: [{ field: "Page count and page list", category: "Scope", explanation: "The full page list is not stated.", priority: "High", question: "Which pages are needed?" }]
  });
  assert.ok(result.missingDecisions.some((item) => item.field === "Page list"));
  assert.equal(result.missingDecisions.some((item) => item.field === "Page count and page list"), false);
});

test("every generated result includes deterministic Build Readiness Radar findings", () => {
  const result = analyseWithRules("Build a website using Next.js with a REST API. Use MFA and test with WCAG 2.2 AA.");
  assert.equal(result.readiness.dimensions.length, 10);
  assert.ok(result.readiness.dimensions.some((item) => item.id === "security-access" && item.state === "Addressed in request"));
  assert.ok(result.readiness.dimensions.some((item) => item.id === "accessibility-inclusive-ux" && item.state === "Addressed in request"));
  for (const dimension of result.readiness.dimensions) {
    for (const evidence of dimension.evidence) {
      assert.equal(result.originalRequest.slice(evidence.start, evidence.end), evidence.quote);
    }
  }
});


test("full analysis result includes an evidence-backed acceptance verification matrix", async () => {
  const { analyseWithRules } = await import("../src/lib/core.mjs");
  const request = "Build a website with a contact form and an admin panel. Do not include online payments.";
  const result = analyseWithRules(request);
  assert.ok(result.verificationMatrix);
  assert.ok(result.verificationMatrix.cases.length > 0);
  for (const item of result.verificationMatrix.cases) {
    assert.equal(request.slice(item.start, item.end), item.evidence);
    assert.equal(item.requirement, item.evidence);
  }
  assert.ok(result.verificationMatrix.cases.some((item) => item.polarity === "negative"));
});
