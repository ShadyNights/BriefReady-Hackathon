import test from "node:test";
import assert from "node:assert/strict";
import { scanSensitiveInput, redactSensitiveInput } from "../src/lib/intake-security.mjs";

test("empty and ordinary project requests produce no sensitive findings", () => {
  assert.deepEqual(scanSensitiveInput(""), []);
  assert.deepEqual(scanSensitiveInput("Build a website with a contact form and product pages."), []);
});

test("GitHub tokens are flagged without exposing their full value", () => {
  const secret = "ghp_123456789012345678901234567890123456";
  const findings = scanSensitiveInput(`Use this token ${secret} for deployment.`);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].kind, "credential");
  assert.equal(findings[0].severity, "high");
  assert.equal(findings[0].maskedValue.includes(secret), false);
});

test("AWS key identifiers and private key blocks are detected", () => {
  const source = "AWS key AKIA1234567890ABCDEF and -----BEGIN PRIVATE KEY-----\nABCDEFGHIJKLMNOPQRSTUVWXYZ123456\n-----END PRIVATE KEY-----";
  const findings = scanSensitiveInput(source);
  assert.ok(findings.some((item) => item.detectorId === "aws-key"));
  assert.ok(findings.some((item) => item.detectorId === "private-key"));
});

test("credential assignments are detected case-insensitively", () => {
  const findings = scanSensitiveInput("api_key = abcdefghijklmnopqrstuvwxyz123456");
  assert.equal(findings.length, 1);
  assert.equal(findings[0].detectorId, "credential-assignment");
});

test("email and phone numbers are advisory personal-data findings", () => {
  const findings = scanSensitiveInput("Contact jane.doe@example.com or +91 98765 43210.");
  assert.ok(findings.some((item) => item.detectorId === "email" && item.severity === "medium"));
  assert.ok(findings.some((item) => item.detectorId === "phone" && item.severity === "medium"));
});

test("redaction is explicit and leaves unrelated source text unchanged", () => {
  const secret = "ghp_123456789012345678901234567890123456";
  const source = `Build a site. Token: ${secret}. Keep this sentence.`;
  const finding = scanSensitiveInput(source)[0];
  const redacted = redactSensitiveInput(source, [finding.id]);
  assert.equal(redacted.redactedCount, 1);
  assert.ok(redacted.text.includes("[REDACTED_GITHUB_TOKEN]"));
  assert.ok(redacted.text.includes("Build a site."));
  assert.ok(redacted.text.includes("Keep this sentence."));
  assert.equal(redacted.text.includes(secret), false);
});

test("unselected findings remain unchanged", () => {
  const source = "Contact jane@example.com";
  const redacted = redactSensitiveInput(source, []);
  assert.equal(redacted.text, source);
  assert.equal(redacted.redactedCount, 0);
});

test("overlapping detectors do not create duplicate ranges", () => {
  const source = "password: ghp_123456789012345678901234567890123456";
  const findings = scanSensitiveInput(source);
  for (let index = 1; index < findings.length; index += 1) {
    assert.ok(findings[index].start >= findings[index - 1].end);
  }
});

test("calendar dates are not misreported as phone numbers", () => {
  const findings = scanSensitiveInput("Launch by 2027-01-20 and review on 11/12/2026.");
  assert.equal(findings.some((item) => item.detectorId === "phone"), false);
});
