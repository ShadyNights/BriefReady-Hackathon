/**
 * Client-side sensitive-input preflight. Findings are advisory and deterministic.
 * Redaction is explicit and performed locally before the request is submitted.
 */
const DETECTORS = [
  { id: "private-key", label: "Private key material", kind: "credential", severity: "high", regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]{24,}?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g, replacement: "[REDACTED_PRIVATE_KEY]", advice: "Remove private key material before sending this request to an AI provider." },
  { id: "aws-key", label: "AWS access key identifier", kind: "credential", severity: "high", regex: /\bAKIA[0-9A-Z]{16}\b/g, replacement: "[REDACTED_AWS_KEY]", advice: "Remove cloud credentials. If this key is real, rotate it with its provider." },
  { id: "github-token", label: "GitHub access token", kind: "credential", severity: "high", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, replacement: "[REDACTED_GITHUB_TOKEN]", advice: "Remove source-control credentials and rotate the token if it is real." },
  { id: "slack-token", label: "Slack access token", kind: "credential", severity: "high", regex: /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g, replacement: "[REDACTED_SLACK_TOKEN]", advice: "Remove workspace access tokens before submitting the request." },
  { id: "stripe-secret", label: "Payment provider secret", kind: "credential", severity: "high", regex: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g, replacement: "[REDACTED_PAYMENT_SECRET]", advice: "Remove payment provider secret keys and rotate real exposed credentials." },
  { id: "jwt", label: "JWT-like token", kind: "credential", severity: "high", regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, replacement: "[REDACTED_TOKEN]", advice: "This resembles a signed token. Remove it before provider processing." },
  { id: "credential-assignment", label: "Credential assignment", kind: "credential", severity: "high", regex: /\b(?:api[_ -]?key|client[_ -]?secret|access[_ -]?token|auth[_ -]?token|password|passwd|secret)\s*[:=]\s*(?:"[^"]{8,}"|'[^']{8,}'|[A-Za-z0-9_./+\-=]{12,})/gi, replacement: "[REDACTED_CREDENTIAL]", advice: "Remove the assigned secret value. If it is genuine, rotate it at its issuing service." },
  { id: "email", label: "Email address", kind: "personal-data", severity: "medium", regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: "[REDACTED_EMAIL]", advice: "Check whether this personal or client contact detail is necessary for requirement analysis." },
  { id: "phone", label: "Phone number", kind: "personal-data", severity: "medium", regex: /(?<!\w)(?:\+91[ .-]?)?[6-9]\d{4}[ .-]?\d{5}(?!\w)|(?<!\w)(?:\+?\d{1,3}[ .-]?)?[2-9]\d{2}[ .-]?\d{3}[ .-]?\d{4}(?!\w)/g, replacement: "[REDACTED_PHONE]", advice: "Check whether this contact number is necessary. The detector may flag unrelated numeric identifiers." }
];

function mask(value) {
  if (value.length <= 8) return "•".repeat(value.length);
  return `${value.slice(0, 3)}${"•".repeat(Math.min(12, value.length - 7))}${value.slice(-4)}`;
}

export function scanSensitiveInput(source) {
  if (typeof source !== "string" || !source) return [];
  const findings = [];
  for (const detector of DETECTORS) {
    const regex = new RegExp(detector.regex.source, detector.regex.flags);
    for (const match of source.matchAll(regex)) {
      const value = match[0];
      const start = match.index ?? 0;
      findings.push({
        id: `${detector.id}-${start}-${start + value.length}`,
        detectorId: detector.id,
        label: detector.label,
        kind: detector.kind,
        severity: detector.severity,
        start,
        end: start + value.length,
        maskedValue: mask(value),
        replacement: detector.replacement,
        advice: detector.advice
      });
    }
  }
  findings.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const nonOverlapping = [];
  let cursor = -1;
  for (const item of findings) {
    if (item.start < cursor) continue;
    nonOverlapping.push(item);
    cursor = item.end;
  }
  return nonOverlapping;
}

export function redactSensitiveInput(source, findingIds) {
  const selected = new Set(findingIds || []);
  const findings = scanSensitiveInput(source).filter((item) => selected.has(item.id));
  let output = source;
  for (const item of findings.sort((a, b) => b.start - a.start)) {
    output = `${output.slice(0, item.start)}${item.replacement}${output.slice(item.end)}`;
  }
  return { text: output, redactedCount: findings.length };
}
