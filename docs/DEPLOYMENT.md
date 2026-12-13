# BriefReady production deployment

This guide applies to BriefReady 1.6.0. The application is a stateless Next.js service: analysis is retained in the browser session and no application database is required by the current product boundary. Groq credentials are read only by server-side code.

## Runtime requirements

- Node.js 22 or later (the container image uses Node 22 Alpine).
- A supported Next.js 16 deployment environment.
- HTTPS at the public edge for production traffic.
- `GROQ_API_KEY` configured as a server-side secret for AI-assisted analysis. Without it, the API intentionally returns deterministic rules/demo analysis.

## Environment

Start from `.env.example`. Configure at least:

- `GROQ_API_KEY`: secret from the Groq console. Never prefix it with `NEXT_PUBLIC_`.
- `GROQ_MODEL`: the allow-listed strict structured-output model configured by the project.
- `BRIEFREADY_RATE_LIMIT_PER_MINUTE`: per-client request limit (1–60; default 12).

When running behind a reverse proxy, set `BRIEFREADY_TRUST_PROXY_HEADERS=true` only if the proxy overwrites (does not merely append untrusted client values to) `X-Forwarded-Host` and `X-Forwarded-Proto`. Set `BRIEFREADY_CLIENT_IP_HEADER` only to a header that the proxy overwrites with the actual client address. Never trust arbitrary `X-Forwarded-For` input.

Production builds emit HSTS because this deployment profile requires public HTTPS. Terminate TLS at the hosting platform or reverse proxy before exposing the service. Do not expose the production app over plain HTTP.

## Verify and run with Node

```bash
npm install
npm run verify
npm run start
```

The source archive does not include a generated `package-lock.json` because the package registry was unavailable during this build. In a network-enabled checkout, run `npm install` once and commit the generated lockfile; after that, switch CI and Docker dependency installation to `npm ci` for repeatable builds.

Set `NODE_ENV=production`, `PORT=3000`, and `HOSTNAME=0.0.0.0` in the service environment. The `verify` script runs unit/domain tests, TypeScript, ESLint and the production build. The service listens on port 3000 by default.

## Docker

```bash
docker build -t briefready:1.6.0 .
docker run --rm --name briefready \
  --env-file .env \
  -p 3000:3000 \
  briefready:1.6.0
```

The image uses Next.js standalone output, runs as a non-root user, binds to `0.0.0.0:3000`, and has a liveness health check against `/api/health`.

## Health and smoke checks

```bash
curl -fsS http://127.0.0.1:3000/api/health
curl -I http://127.0.0.1:3000/
```

`/api/health` is a liveness endpoint. It confirms that the Next.js process can serve requests; it deliberately does not call Groq or claim that external AI credentials are valid.

After deployment, test the public HTTPS URL from a clean browser session:

1. Load the home page and confirm there are no browser-console errors.
2. Run one sample brief analysis. Confirm the API returns HTTP 200 and the mode notice is accurate (Groq or deterministic rules/demo).
3. Test a request containing a benign email/phone-like example to confirm the Secure Intake Shield behaves as expected; do not use real secrets.
4. Verify the application works at narrow mobile widths and at desktop widths.
5. Confirm `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy` response headers. Confirm HSTS is present on the public HTTPS deployment.

## Deployment boundaries

- The current product is session-only. Do not add a database, account system, CRM, messaging integration or background retention without a separately approved product change.
- No provider availability, account quota or live Groq inference is proven by a liveness check or unit test. Verify a real AI request in the target environment.
- Put the service behind a maintained HTTPS reverse proxy or managed platform ingress. Do not expose a plain-HTTP Node process directly to the public internet.
- The current rate limiter is bounded in-memory state per Node process. Run a single application replica unless your ingress provides shared/distributed rate limiting for `/api/analyze`; the in-process limiter is not a cluster-wide quota.
- Keep `.env`, `.env.local` and deployment secrets out of source control and container build context.
