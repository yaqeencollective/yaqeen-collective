import { NextResponse } from "next/server";

/**
 * Liveness probe for uptime monitors and the host's health check. It answers "is the web server up", nothing else:
 * no database call (so it is not a keep-alive for any provider, and a database outage is reported by the checkout and
 * the admin health panel, not hidden here), no secrets, no version or environment details.
 */
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
