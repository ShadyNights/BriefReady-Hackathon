import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { analyseWithRules } from "@/lib/core.mjs";
import { analyseWithProvider, isProviderConfigured } from "@/lib/provider";
import { GroqProviderError } from "@/lib/groq-client.mjs";
import { allowRequest } from "@/lib/rate-limit.mjs";
import { getTrustedClientKey, isSameOrigin, readJsonBodyLimited, RequestGuardError } from "@/lib/http-guards.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 48 * 1024;
const RequestSchema = z.object({
  request: z.string().max(10_000, "The request is too long. Keep it under 10,000 characters.")
    .refine((value) => value.trim().length >= 12, "Please enter at least 12 meaningful characters so the request can be reviewed.")
}).strict();

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  const responseHeaders = new Headers({
    "Cache-Control": "no-store, max-age=0",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff"
  });
  new Headers(headers).forEach((value, key) => responseHeaders.set(key, value));
  return NextResponse.json(data, { status, headers: responseHeaders });
}

function publicProviderError(error: GroqProviderError) {
  switch (error.code) {
    case "GROQ_NOT_CONFIGURED": return "AI analysis is not configured on the server. Use demo mode or contact the application operator.";
    case "GROQ_MODEL_UNSUPPORTED":
    case "GROQ_INVALID_CONFIG": return "The server AI configuration is invalid. Contact the application operator.";
    case "GROQ_AUTH_FAILED": return "Groq rejected the server API key. The application operator must verify the provider credentials.";
    case "GROQ_RATE_LIMITED": return "Groq rate limits or account quota were reached. Retry after the indicated interval.";
    case "GROQ_TIMEOUT": return "Groq did not complete the analysis before the timeout. Your source request remains in this session; retry when ready.";
    case "GROQ_OUTPUT_TRUNCATED": return "Groq could not complete the structured analysis within the response limit. Shorten the source request and retry.";
    case "GROQ_RESPONSE_TOO_LARGE":
    case "GROQ_INVALID_UTF8":
    case "GROQ_INVALID_RESPONSE":
    case "GROQ_EMPTY_RESPONSE":
    case "GROQ_REFUSAL":
    case "GROQ_BAD_REQUEST":
    case "GROQ_INPUT_TOO_LARGE":
    case "GROQ_UPSTREAM_FAILURE":
    case "GROQ_NETWORK_ERROR": return "Groq could not complete the analysis. Retry shortly; the original request has not been stored by the application.";
    default: return "The AI provider could not complete the analysis. Retry shortly or use the clearly labelled demo mode.";
  }
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  if (!isSameOrigin(request)) {
    return json({
      error: "This request did not match the application origin. Reopen BriefReady using the same hostname or IP shown in your browser address bar, then retry.",
      code: "ORIGIN_REJECTED",
      requestId
    }, 403, { "X-Request-ID": requestId });
  }

  const configuredLimit = Number(process.env.BRIEFREADY_RATE_LIMIT_PER_MINUTE || 12);
  const limit = Number.isFinite(configuredLimit) ? Math.min(Math.max(Math.floor(configuredLimit), 1), 60) : 12;
  const rate = allowRequest(getTrustedClientKey(request, process.env.BRIEFREADY_CLIENT_IP_HEADER || "x-real-ip"), limit);
  if (!rate.allowed) {
    return json({ error: "Too many analyses were requested. Please wait before trying again.", code: "RATE_LIMITED", retryAfter: rate.retryAfter, requestId }, 429, {
      "Retry-After": String(rate.retryAfter),
      "X-Request-ID": requestId
    });
  }

  const mediaType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    return json({ error: "Send the request as application/json.", code: "UNSUPPORTED_MEDIA_TYPE", requestId }, 415, { "X-Request-ID": requestId });
  }

  let body: unknown;
  try {
    body = await readJsonBodyLimited(request, MAX_BODY_BYTES);
  } catch (error) {
    const code = error instanceof RequestGuardError ? error.code : "INVALID_JSON";
    if (code === "PAYLOAD_TOO_LARGE") return json({ error: "The submitted request is too large. Shorten it and try again.", code, requestId }, 413, { "X-Request-ID": requestId });
    if (code === "INVALID_CONTENT_LENGTH") return json({ error: "The request has an invalid content length.", code, requestId }, 400, { "X-Request-ID": requestId });
    if (code === "EMPTY_BODY") return json({ error: "The request body is empty.", code, requestId }, 400, { "X-Request-ID": requestId });
    if (code === "INVALID_UTF8") return json({ error: "The request body is not valid UTF-8.", code, requestId }, 400, { "X-Request-ID": requestId });
    return json({ error: "The request body must be valid JSON.", code: "INVALID_JSON", requestId }, 400, { "X-Request-ID": requestId });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return json({ error: issue?.message || "Please check your project request and try again.", code: "VALIDATION_ERROR", requestId }, 400, { "X-Request-ID": requestId });
  }

  try {
    const result = isProviderConfigured()
      ? await analyseWithProvider(parsed.data.request, { signal: request.signal })
      : analyseWithRules(parsed.data.request);

    return json({
      result,
      requestId,
      notice: result.mode === "rules"
        ? "Demo analysis mode is active because GROQ_API_KEY is not configured. Add the key on the server for Groq model-assisted contextual analysis. Review rule-based findings carefully."
        : "Groq AI analysis completed and passed structural and exact-source-evidence validation. Review all classifications before using this draft."
    }, 200, { "X-Request-ID": requestId });
  } catch (error) {
    if (request.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return json({ error: "The analysis request was cancelled.", code: "REQUEST_CANCELLED", requestId }, 499, { "X-Request-ID": requestId });
    }
    const message = error instanceof Error ? error.message : "";
    const groqFailure = error instanceof GroqProviderError;
    const isProviderFailure = groqFailure || /provider|timed out|rate limit|credentials|malformed|invalid structured|exact source/i.test(message);
    const status = groqFailure
      ? (error.code === "GROQ_TIMEOUT" ? 504 : error.code === "GROQ_RATE_LIMITED" ? 503 : error.status === 401 || error.status === 403 ? 503 : 502)
      : isProviderFailure ? 502 : 500;
    const responseHeaders = new Headers({ "X-Request-ID": requestId });
    if (groqFailure && error.retryAfter !== undefined) responseHeaders.set("Retry-After", String(error.retryAfter));
    // Log only a request identifier and error class. Never log the source request, evidence or provider response.
    console.error("[BriefReady] analysis failed", {
      requestId,
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorCode: groqFailure ? error.code : "ANALYSIS_FAILED"
    });
    return json({
      error: groqFailure ? publicProviderError(error) : isProviderFailure ? "The analysis provider could not complete the request. Retry shortly; no result was applied." : "The analysis could not be completed. Your original request has not been stored; please retry.",
      code: groqFailure ? error.code : isProviderFailure ? "PROVIDER_FAILURE" : "ANALYSIS_FAILED",
      requestId,
      ...(groqFailure && error.retryAfter !== undefined ? { retryAfter: error.retryAfter } : {})
    }, status, responseHeaders);
  }
}
