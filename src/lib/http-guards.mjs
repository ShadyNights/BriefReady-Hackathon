/** HTTP boundary guards shared by the Next.js route and the Node test suite. */

export class RequestGuardError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "RequestGuardError";
    this.code = code;
  }
}

export async function readJsonBodyLimited(request, maxBytes = 48 * 1024) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength.trim())) throw new RequestGuardError("INVALID_CONTENT_LENGTH", "Invalid Content-Length header.");
    if (Number(declaredLength) > maxBytes) throw new RequestGuardError("PAYLOAD_TOO_LARGE", "Request body exceeds the configured limit.");
  }
  if (!request.body) throw new RequestGuardError("EMPTY_BODY", "Request body is empty.");

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel("Body limit exceeded."); } catch { /* The request stream may already be closed. */ }
        throw new RequestGuardError("PAYLOAD_TOO_LARGE", "Request body exceeds the configured limit.");
      }
      chunks.push(value);
    }
  } finally {
    try { reader.releaseLock(); } catch { /* Ignore an already released reader. */ }
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let decoded;
  try { decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw new RequestGuardError("INVALID_UTF8", "Request body is not valid UTF-8."); }
  try { return JSON.parse(decoded); }
  catch { throw new RequestGuardError("INVALID_JSON", "Request body is not valid JSON."); }
}

export function isSameOrigin(request) {
  const originHeader = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  if (!originHeader) {
    // This endpoint is browser-facing. If Origin is absent, require Fetch Metadata
    // to identify an explicitly same-origin request rather than accepting an
    // unclassified originless request by default.
    return fetchSite === "same-origin";
  }

  try {
    const origin = new URL(originHeader);
    if (!(["http:", "https:"].includes(origin.protocol)) || origin.username || origin.password) return false;

    const requestUrl = new URL(request.url);
    const trustProxyHeaders = process.env.BRIEFREADY_TRUST_PROXY_HEADERS === "true";
    const forwardedHost = trustProxyHeaders
      ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
      : null;
    const targetHost = (forwardedHost || request.headers.get("host") || requestUrl.host).toLowerCase();

    if (origin.host.toLowerCase() !== targetHost) return false;

    // Next may construct request.url using an internal proxy URL. Compare the
    // browser-visible scheme when the proxy is explicitly trusted; otherwise
    // compare schemes whenever the Request URL and Host header describe the
    // same authority. If they differ, the Host comparison above remains the
    // browser-origin check at the application boundary.
    const forwardedProto = trustProxyHeaders
      ? request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
      : null;
    const requestHost = request.headers.get("host")?.trim().toLowerCase();
    const expectedProtocol = forwardedProto
      ? `${forwardedProto.replace(/:$/, "")}:`
      : requestHost && requestHost === requestUrl.host.toLowerCase()
        ? requestUrl.protocol
        : null;

    if (expectedProtocol && origin.protocol !== expectedProtocol) return false;
    return true;
  } catch {
    return false;
  }
}

export function getTrustedClientKey(request, configuredHeader = "x-real-ip") {
  const headerName = String(configuredHeader || "x-real-ip").toLowerCase();
  const trustedHeaders = new Set(["x-real-ip", "cf-connecting-ip", "x-vercel-forwarded-for"]);
  if (!trustedHeaders.has(headerName)) return "unattributed-client";
  const value = request.headers.get(headerName)?.trim();
  if (!value || value.length > 64 || /[\r\n,\s]/.test(value)) return "unattributed-client";
  return value;
}
