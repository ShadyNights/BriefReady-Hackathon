import { test, expect } from "@playwright/test";

const demoRequest = "Build a modern website for my clothing business quickly. It should have product pages and an admin panel. I need it launched next month.";

test("first-time user can complete the core flow in demo mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Good projects start/i })).toBeVisible();
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await expect(page.locator("#project-request")).toHaveValue(demoRequest);
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Rule-based demo analysis")).toBeVisible();
  await expect(page.getByText(/website for my clothing business/).first()).toBeVisible();
  await page.getByRole("tab", { name: /Draft brief/i }).click();
  await expect(page.getByRole("heading", { name: "Draft project brief" })).toBeVisible();
  await page.getByRole("tab", { name: /Checklist/i }).click();
  await expect(page.getByRole("heading", { name: "Deliverables checklist" })).toBeVisible();
  await page.getByRole("tab", { name: /Client questions/i }).click();
  await expect(page.getByRole("heading", { name: "Questions to ask next" })).toBeVisible();
});

test("empty input receives a useful validation message", async ({ page }) => {
  await page.goto("/");
  const analyze = page.getByRole("button", { name: /Analyse request/i });
  await expect(analyze).toBeDisabled();
  await page.locator("#project-request").fill("Too short");
  await expect(analyze).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "Enter at least 12 characters" })).toBeVisible();
});

test("generated brief is editable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Draft brief/i }).click();
  const objective = page.locator("#brief-objective");
  await objective.fill("Edited objective for judge test.");
  await expect(objective).toHaveValue("Edited objective for judge test.");
});

test("negative requirements are visibly marked as exclusions and not confirmed deliverables", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Create a website for our clinic. No login, no online payments, and no admin panel.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Excluded", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Admin panel capabilities/)).toHaveCount(0);
  await expect(page.getByText(/Online purchase and payment flow/)).toHaveCount(0);
});

test("review tabs support arrow-key navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  const reviewTab = page.getByRole("tab", { name: /Requirement review/i });
  await reviewTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Scope integrity/i })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Build readiness/i })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "briefready-tab-readiness");
});

test("editing the original request marks an existing analysis as stale", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.locator("#project-request").fill("Create a mobile application for clinic appointments and reminders.");
  await expect(page.getByText(/request text has changed since this review was generated/i)).toBeVisible();
});

test("source quotations can be located in the preserved original request", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  const locateButton = page.getByRole("button", { name: /Locate in original request/i }).first();
  await expect(locateButton).toBeVisible();
  await locateButton.click();
  await expect(page.locator(".source-text mark").first()).toBeVisible();
});

test("page count is confirmed while the unspecified page list remains a missing decision", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a website with 5 pages.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".requirement-statement").filter({ hasText: "5 pages" })).toBeVisible();
  await expect(page.getByText("Page list", { exact: true })).toBeVisible();
});

test("role-based capabilities remain individually visible and actionable", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Teachers can upload assignments. Parents should view notices.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".requirement-statement").filter({ hasText: "Teachers can upload assignments" })).toBeVisible();
  await expect(page.locator(".requirement-statement").filter({ hasText: "Parents should view notices" })).toBeVisible();
});

test("checklist deliverables can be edited and marked complete", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a website with a contact form.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Checklist/i }).click();
  const deliverable = page.getByLabel("Edit confirmed deliverable").first();
  await deliverable.fill("Build the approved website and contact form");
  await expect(deliverable).toHaveValue("Build the approved website and contact form");
  await page.getByRole("checkbox", { name: "Mark confirmed deliverable as complete" }).first().check();
  await expect(page.getByRole("checkbox", { name: "Mark confirmed deliverable as incomplete" }).first()).toBeChecked();
});

test("a Missing decision can be marked not applicable and restored", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  const markButton = page.getByRole("button", { name: "Mark not applicable" }).first();
  await markButton.click();
  await expect(page.getByRole("button", { name: "Restore decision" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Restore decision" }).first().click();
  await expect(page.getByRole("button", { name: "Mark not applicable" }).first()).toBeVisible();
});

test("client questions are editable and their priority can be changed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Client questions/i }).click();
  const question = page.getByLabel("Edit client question 1", { exact: true });
  await question.fill("What exact launch date should we plan against?");
  await expect(question).toHaveValue("What exact launch date should we plan against?");
  await page.getByLabel("Change priority for question 1", { exact: true }).selectOption("Low");
  await expect(page.getByLabel("Change priority for question 1", { exact: true })).toHaveValue("Low");
});

test("complete result can be copied as a single editable output bundle", async ({ page }) => {
  await page.goto("/");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Copy all results" }).click();
  await expect(page.getByRole("status").filter({ hasText: "all results copied to clipboard" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("ORIGINAL REQUEST");
  expect(copied).toContain("BRIEFREADY — PROJECT BRIEF");
  expect(copied).toContain("CONFIRMED DELIVERABLES");
  expect(copied).toContain("CLIENT QUESTIONS");
});

test("mobile viewport has no horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Good projects start/i })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
});

test("unknown routes display a useful not-found recovery path", async ({ page }) => {
  await page.goto("/definitely-not-a-briefready-route");
  await expect(page.getByRole("heading", { name: /This page does not exist/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Return to BriefReady/i })).toHaveAttribute("href", "/");
});

test("ScopeGuard exposes the scope coverage and decision-impact maps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Scope integrity/i }).click();
  await expect(page.getByRole("heading", { name: "Scope integrity center" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Requirement coverage map" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Decision impact map" })).toBeVisible();
  await expect(page.getByText(/This does not mean the entire dimension is complete/).first()).toBeVisible();
});

test("ScopeGuard presents both sides of a contradictory requirement", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Include payments in the online store. Do not include payments.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("alert").filter({ hasText: /direct scope conflict/i })).toBeVisible();
  await page.getByRole("tab", { name: /Scope integrity/i }).click();
  await expect(page.getByText("Conflicting direction: Payments and checkout")).toBeVisible();
  await expect(page.getByText(/payments in the online store/).first()).toBeVisible();
  await expect(page.getByText(/Do not include payments/).first()).toBeVisible();
  await expect(page.getByText("Client decision required").first()).toBeVisible();
});

test("Secure Intake Shield locally redacts a detected GitHub token before analysis", async ({ page }) => {
  const token = "ghp_123456789012345678901234";
  await page.goto("/");
  await page.locator("#project-request").fill(`Build a GitHub integration for our project. The token is ${token}. Include an admin dashboard.`);
  await expect(page.getByRole("heading", { name: "Secure intake check" })).toBeVisible();
  const securePanel = page.locator(".secure-intake-panel");
  await expect(securePanel).toContainText("GitHub access token");
  await expect(securePanel.locator("code")).not.toContainText(token);
  await securePanel.getByRole("button", { name: /Redact all detected values/i }).click();
  await expect(page.locator("#project-request")).toHaveValue(/\[REDACTED_GITHUB_TOKEN\]/);
  await expect(page.locator(".secure-intake-safe")).toContainText("Local secure-intake check complete");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".source-text")).toContainText("[REDACTED_GITHUB_TOKEN]");
  await expect(page.locator(".source-text")).not.toContainText(token);
});

test("client decision ledger requires a human review and reopens after an answer changes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("tab", { name: /Client questions/i }).click();
  await expect(page.getByRole("heading", { name: "Client decision ledger" })).toBeVisible();
  const response = page.getByLabel("Record client response for question 1", { exact: true });
  const reviewButton = page.getByRole("button", { name: "Mark response reviewed" }).first();
  await expect(reviewButton).toBeDisabled();
  await response.fill("The launch deadline is 20 January 2027.");
  await expect(page.getByText("Response captured · review needed").first()).toBeVisible();
  await reviewButton.click();
  await expect(page.getByText("Reviewed by you").first()).toBeVisible();
  await page.getByRole("button", { name: "Copy questions" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "questions copied to clipboard" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Client response: The launch deadline is 20 January 2027.");
  expect(copied).toContain("Response review: Reviewed by user");
  await response.fill("Correction: the launch deadline is 22 January 2027.");
  await expect(page.getByText("Response captured · review needed").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark response reviewed" }).first()).toBeEnabled();
});

test("Secure Intake Shield blocks provider submission until the user explicitly acknowledges sensitive text", async ({ page }) => {
  const token = "ghp_123456789012345678901234";
  let submittedBody: { request?: string } | undefined;
  await page.route("**/api/analyze", async (route) => {
    submittedBody = route.request().postDataJSON() as { request?: string };
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Mock provider unavailable." }) });
  });
  await page.goto("/");
  await page.locator("#project-request").fill(`Build a source repository integration. Credential: ${token}. Provide a dashboard.`);
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("alert").filter({ hasText: /Review the Secure Intake Check/i })).toBeVisible();
  expect(submittedBody).toBeUndefined();
  await page.getByLabel(/I reviewed these findings and explicitly approve sending the request as written/i).check();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect.poll(() => submittedBody?.request).toContain(token);
  await expect(page.getByRole("alert").filter({ hasText: "Mock provider unavailable." })).toBeVisible();
});


test("Build Readiness Radar exposes engineering decisions and filters review dimensions", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build an AI chatbot for our customers. Make it fast and secure.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Build readiness/i }).click();
  await expect(page.getByRole("heading", { name: "Build Readiness Radar" })).toBeVisible();
  await expect(page.getByText("10 of 10 shown")).toBeVisible();
  await expect(page.getByText("AI behaviour and human oversight")).toBeVisible();
  await page.getByRole("button", { name: "Needs attention" }).click();
  await expect(page.getByText("Not mentioned", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("10 of 10 shown")).toHaveCount(0);
});

test("Build Readiness Radar treats non-digital technical dimensions as not applicable", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Write a two-page research summary about urban gardening.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Build readiness/i }).click();
  await expect(page.getByText("Not applicable", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/does not identify a digital product or AI system/i).first()).toBeVisible();
});

test("Build Readiness Radar source evidence can be located in the original request", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a mobile app for Android using Flutter.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Build readiness/i }).click();
  const locateButton = page.getByRole("button", { name: "Locate" }).first();
  await expect(locateButton).toBeVisible();
  await locateButton.click();
  const selectedText = await page.evaluate(() => window.getSelection()?.toString() || "");
  expect(selectedText.length).toBeGreaterThan(0);
});

test("Scope Drift Sentinel compares a follow-up, exposes reversals and never calls silence removal", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a website for our clothing business with product pages and customer login.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("tab", { name: /Scope changes/i }).click();
  await expect(page.getByRole("heading", { name: /Compare a client update/i })).toBeVisible();
  await page.locator("#scope-delta-revision").fill("Keep the product pages, but do not include customer login. Add a customer search feature.");
  await page.locator(".scope-delta-panel").getByRole("button", { name: /Compare scope changes/i }).click();
  await expect(page.getByRole("heading", { name: /What changed between the two requests/i })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Explicit direction conflicts/i)).toBeVisible();
  await expect(page.getByText(/Not restated — not proof of removal/i)).toBeVisible();
  await expect(page.getByText(/not evidence that the client removed or withdrew it/i).first()).toBeVisible();
});

test("Scope Drift Sentinel requires Secure Intake acknowledgement for flagged client updates", async ({ page }) => {
  const token = "ghp_123456789012345678901234567890123456";
  let analyzeCalls = 0;
  let sentUpdate: string | undefined;
  await page.route("**/api/analyze", async (route) => {
    analyzeCalls += 1;
    if (analyzeCalls === 1) return route.continue();
    const body = route.request().postDataJSON() as { request?: string };
    sentUpdate = body.request;
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Mock Groq provider unavailable." }) });
  });
  await page.goto("/");
  await page.locator("#project-request").fill("Build a website for a business with product pages and a contact form.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Scope changes/i }).click();
  await page.locator("#scope-delta-revision").fill(`Add customer search. Credential: ${token}.`);
  await page.locator(".scope-delta-panel").getByRole("button", { name: /Compare scope changes/i }).click();
  await expect(page.getByRole("alert").filter({ hasText: /Secure Intake Check/i })).toBeVisible();
  expect(analyzeCalls).toBe(1);
  expect(sentUpdate).toBeUndefined();
  await page.getByRole("button", { name: /Redact all detected values/i }).click();
  await expect(page.locator("#scope-delta-revision")).not.toContainText(token);
});


test("Scope Drift Sentinel blocks comparison when the original request has changed since analysis", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a website for a small business with a contact form.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Scope changes/i }).click();
  await page.locator("#scope-delta-revision").fill("Add a customer search function and keep the contact form.");
  await page.locator("#project-request").fill("Build a mobile application for field technicians with offline support.");
  await expect(page.locator(".scope-delta-panel [role=alert]")).toContainText(/baseline is stale/i);
  await expect(page.locator(".scope-delta-panel").getByRole("button", { name: /Compare scope changes/i })).toBeDisabled();
});


test("acceptance verification matrix contains source-backed proposed cases and editable review fields", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Verification plan/i }).click();
  await expect(page.getByRole("heading", { name: "Acceptance verification matrix" })).toBeVisible();
  await expect(page.getByText("ORIGINAL REQUIREMENT").first()).toBeVisible();
  const criteria = page.getByLabel("Acceptance criteria / pass basis").first();
  await criteria.fill("The client and team agree the tested pass condition before release.");
  await expect(criteria).toHaveValue("The client and team agree the tested pass condition before release.");
  await page.getByRole("button", { name: "Mark reviewed by team" }).first().click();
  await expect(page.getByText("Reviewed by team").first()).toBeVisible();
});

test("complete result export includes the acceptance verification matrix and its disclaimer", async ({ page }) => {
  await page.goto("/");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Copy all results" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("BRIEFREADY — ACCEPTANCE VERIFICATION MATRIX");
  expect(copied).toContain("not a test execution report");
});

test("editing the original request marks the previous analysis as stale", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.locator("#project-request").fill("Build a new product landing page for our company with a contact form.");
  await expect(page.locator(".stale-result-banner")).toContainText(/request text has changed/i);
});

test("verification expected observation is editable and editing reopens team review", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Customers can search products by name.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Verification plan/i }).click();

  const reviewButton = page.getByRole("button", { name: "Mark reviewed by team" }).first();
  await reviewButton.click();
  await expect(page.getByText("Reviewed by team").first()).toBeVisible();

  const observation = page.getByLabel("Expected observation").first();
  await observation.fill("The displayed results match the product name entered by the user.");
  await expect(observation).toHaveValue("The displayed results match the product name entered by the user.");
  await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed by team" }).first()).toBeEnabled();
});

test("negative requirement creates an exclusion verification, not a positive deliverable test", async ({ page }) => {
  await page.goto("/");
  await page.locator("#project-request").fill("Build a clinic website. Do not collect patient data.");
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Verification plan/i }).click();
  await expect(page.getByText("Exclusion verification", { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/Verify that this exclusion remains enforced/i).first()).toBeVisible();
  await expect(page.locator(".verification-evidence").filter({ hasText: "Do not collect patient data" })).toBeVisible();
});

test("standalone verification matrix copy contains evidence and human-review disclaimer", async ({ page }) => {
  await page.goto("/");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: /Clothing website/i }).click();
  await page.getByRole("button", { name: /Analyse request/i }).click();
  await expect(page.getByRole("heading", { name: /Your brief is taking shape/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("tab", { name: /Verification plan/i }).click();
  await page.getByRole("button", { name: "Copy verification matrix" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("BRIEFREADY — ACCEPTANCE VERIFICATION MATRIX");
  expect(copied).toContain("Source:");
  expect(copied).toContain("not a test execution report");
});
