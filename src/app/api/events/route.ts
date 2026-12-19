import { NextRequest, NextResponse } from "next/server";
import { parseEvent } from "@/lib/analytics";
import { dbReady } from "@/lib/db-ready";

/** First-party event intake. Off unless analytics is switched on; deduplicated on the client-generated event id. */
export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_ANALYTICS !== "on") return new NextResponse(null, { status: 204 });
  const ev = parseEvent(await req.json().catch(() => null));
  if (!ev) return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  if (!dbReady()) return new NextResponse(null, { status: 204 });
  // Only the live site records measurement. Previews, local builds and tests never write events, so they cannot contaminate real traffic figures.
  if (process.env.VERCEL_ENV !== "production" && process.env.ANALYTICS_ALLOW_NON_PRODUCTION !== "1") return new NextResponse(null, { status: 204 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    await createServerClient().from("analytics_events").upsert(
      {
        event_id: ev.id, name: ev.name, anon_id: ev.anonId, session_id: ev.sessionId, path: ev.path, product_handle: ev.handle ?? null,
        value_pence: ev.valuePence ?? null, referrer: ev.referrer ?? null, utm_source: ev.attribution?.source ?? null,
        utm_medium: ev.attribution?.medium ?? null, utm_campaign: ev.attribution?.campaign ?? null, utm_content: ev.attribution?.content ?? null, utm_term: ev.attribution?.term ?? null,
        creator_ref: ev.attribution?.creator ?? null, is_landing: ev.landing === true, is_returning: ev.returning === true,
      },
      { onConflict: "event_id", ignoreDuplicates: true },
    );
  } catch { /* measurement must never break shopping */ }
  return new NextResponse(null, { status: 204 });
}
