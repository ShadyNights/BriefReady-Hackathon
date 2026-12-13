import test from "node:test";
import assert from "node:assert/strict";
import { getTrustedClientKey, isSameOrigin, readJsonBodyLimited, RequestGuardError } from "../src/lib/http-guards.mjs";
import { createRateLimiter } from "../src/lib/rate-limit.mjs";

function request(body, headers = {}) {
  return new Request("https://briefready.example/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body
  });
}

test("limited JSON reader accepts valid request bodies when Content-Length is absent", async () => {
  const req = request(JSON.stringify({ request: "Build a website for the company." }));
  assert.equal(req.headers.get("content-length"), null);
  assert.deepEqual(await readJsonBodyLimited(req, 1_024), { request: "Build a website for the company." });
});

test("limited JSON reader rejects oversized streamed bodies without Content-Length", async () => {
  const req = request(JSON.stringify({ request: "x".repeat(300) }));
  await assert.rejects(() => readJsonBodyLimited(req, 100), (error) => error instanceof RequestGuardError && error.code === "PAYLOAD_TOO_LARGE");
});

test("limited JSON reader rejects invalid JSON", async () => {
  await assert.rejects(() => readJsonBodyLimited(request("{bad json")), (error) => error instanceof RequestGuardError && error.code === "INVALID_JSON");
});

test("limited JSON reader rejects invalid UTF-8", async () => {
  const req = new Request("https://briefready.example/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new Uint8Array([0xff, 0xfe])
  });
  await assert.rejects(() => readJsonBodyLimited(req), (error) => error instanceof RequestGuardError && error.code === "INVALID_UTF8");
});

test("limited JSON reader rejects a declared oversized Content-Length before reading", async () => {
  await assert.rejects(() => readJsonBodyLimited(request("{}", { "content-length": "9999" }), 100), (error) => error.code === "PAYLOAD_TOO_LARGE");
});

test("origin guard accepts same-origin requests", () => {
  assert.equal(isSameOrigin(request("{}", { origin: "https://briefready.example" })), true);
});

test("origin guard rejects a mismatched origin and cross-site fetch metadata", () => {
  assert.equal(isSameOrigin(request("{}", { origin: "https://attacker.example" })), false);
  assert.equal(isSameOrigin(request("{}", { "sec-fetch-site": "cross-site" })), false);
});

test("origin guard accepts browser origin matching Host when the internal request URL differs", () => {
  const proxied = new Request("http://next-internal:3000/api/analyze", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "10.170.29.5:3000",
      origin: "http://10.170.29.5:3000",
      "sec-fetch-site": "same-origin"
    },
    body: "{}"
  });
  assert.equal(isSameOrigin(proxied), true);
});

test("origin guard rejects an origin that does not match the browser-visible Host", () => {
  const proxied = new Request("http://next-internal:3000/api/analyze", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "10.170.29.5:3000",
      origin: "http://attacker.example",
      "sec-fetch-site": "cross-site"
    },
    body: "{}"
  });
  assert.equal(isSameOrigin(proxied), false);
});


test("origin guard uses forwarded host and protocol only behind an explicitly trusted proxy", () => {
  const previous = process.env.BRIEFREADY_TRUST_PROXY_HEADERS;
  process.env.BRIEFREADY_TRUST_PROXY_HEADERS = "true";
  try {
    const proxied = new Request("http://next-internal:3000/api/analyze", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "next-internal:3000",
        origin: "https://briefready.example",
        "x-forwarded-host": "briefready.example",
        "x-forwarded-proto": "https",
        "sec-fetch-site": "same-origin"
      },
      body: "{}"
    });
    assert.equal(isSameOrigin(proxied), true);
  } finally {
    if (previous === undefined) delete process.env.BRIEFREADY_TRUST_PROXY_HEADERS;
    else process.env.BRIEFREADY_TRUST_PROXY_HEADERS = previous;
  }
});

test("origin guard rejects same-host requests with a scheme mismatch when authority is direct", () => {
  const direct = new Request("https://briefready.example/api/analyze", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://briefready.example",
      host: "briefready.example"
    },
    body: "{}"
  });
  assert.equal(isSameOrigin(direct), false);
});

test("origin guard rejects unclassified originless requests but accepts same-origin Fetch Metadata", () => {
  assert.equal(isSameOrigin(request("{}")), false);
  assert.equal(isSameOrigin(request("{}", { "sec-fetch-site": "same-origin" })), true);
});

test("trusted client identity ignores arbitrary forwarded-for headers", () => {
  const req = request("{}", { "x-forwarded-for": "203.0.113.12, 198.51.100.2" });
  assert.equal(getTrustedClientKey(req), "unattributed-client");
  assert.equal(getTrustedClientKey(req, "x-forwarded-for"), "unattributed-client");
});

test("trusted client identity accepts a configured trusted proxy header", () => {
  const req = request("{}", { "x-real-ip": "203.0.113.12" });
  assert.equal(getTrustedClientKey(req), "203.0.113.12");
});

test("rate limiter enforces a fixed window and reports retry delay", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxKeys: 100, cleanupEvery: 10 });
  assert.equal(limiter("client-a", 2, 1_000).allowed, true);
  assert.equal(limiter("client-a", 2, 2_000).allowed, true);
  const blocked = limiter("client-a", 2, 3_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfter, 58);
  assert.equal(limiter("client-a", 2, 61_001).allowed, true);
});

test("rate limiter keeps separate client windows isolated", () => {
  const limiter = createRateLimiter();
  limiter("client-a", 1, 1_000);
  assert.equal(limiter("client-a", 1, 1_001).allowed, false);
  assert.equal(limiter("client-b", 1, 1_001).allowed, true);
});
