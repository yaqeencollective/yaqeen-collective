import { NextResponse } from "next/server";
import { hashToken, TOKEN_RE } from "@/lib/gift";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { linkState } from "@/lib/outreach/landing";

/**
 * Records meaningful engagement with a personalised link. It is called by the visitor's browser AFTER the page has loaded and run, so email
 * scanners and link-preview bots (which fetch HTML but do not run scripts) never register as views and can never consume or expire a link.
 * Stores only the link id, an event name and a time: no IP address, no user agent, no personal information.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { token?: unknown; event?: unknown } | null;
  const token = typeof b?.token === "string" ? b.token : ""; const event = b?.event;
  if (!TOKEN_RE.test(token) || !["view", "cta_open", "form_start"].includes(event as string)) return NextResponse.json({ ok: true }); // never reveal whether a link exists
  if (!dbReady() || !(await allowRequest(req, "outreach-engage", 40, 600))) return NextResponse.json({ ok: true });
  try {
    const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
    const { data: link } = await db.from("crm_landing_links").select("id,status,expires_at").eq("token_hash", await hashToken(token)).maybeSingle();
    if (linkState(link) === "ok" && link) await db.from("crm_link_events").insert({ link_id: link.id, event });
  } catch { /* engagement is best effort and must never break the page */ }
  return NextResponse.json({ ok: true });
}
