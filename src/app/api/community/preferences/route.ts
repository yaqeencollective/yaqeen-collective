import { NextRequest, NextResponse } from "next/server";
import { cleanTopics, cleanInterests } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Preference centre: change what you hear about, or unsubscribe from everything. Authorised by the private token in the member's own emails. */
export async function POST(req: NextRequest) {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { token?: unknown; action?: unknown; topics?: unknown; interests?: unknown } | null;
  if (!b || typeof b.token !== "string" || !UUID.test(b.token)) return NextResponse.json({ error: "This link is not valid." }, { status: 400 });
  if (!(await allowRequest(req, "prefs", 20, 600))) return NextResponse.json({ error: "Too many attempts. Please try again shortly." }, { status: 429 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
    const { data: s } = await db.from("subscribers").select("id,status").eq("unsubscribe_token", b.token).maybeSingle();
    if (!s) return NextResponse.json({ error: "This link is not valid." }, { status: 404 });
    if (b.action === "unsubscribe") {
      await db.from("subscribers").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", s.id);
      await db.from("consent_events").insert({ subscriber_id: s.id, action: "opt_out", text_shown: "Unsubscribed from the preference centre", source: "preferences" });
      return NextResponse.json({ ok: true, unsubscribed: true });
    }
    const topics = cleanTopics(b.topics); const interests = cleanInterests(b.interests);
    await db.from("subscribers").update({ topics, interests }).eq("id", s.id);
    await db.from("consent_events").insert({ subscriber_id: s.id, action: "preferences", text_shown: JSON.stringify(topics), source: "preferences" });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
