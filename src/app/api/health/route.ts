import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Liveness probe only. Provider credentials and external services are not queried here. */
export function GET() {
  return NextResponse.json(
    { status: "ok", service: "briefready", timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" } }
  );
}
