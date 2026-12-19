import { NextResponse } from "next/server";
import { hashToken } from "@/lib/gift";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { linkState, parseLead, type Link } from "@/lib/outreach/landing";

/** Public lead capture from a personalised link. It records an enquiry or a gift request in the CRM and nothing else: no order, no stock hold, no email is sent. */
export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  if (!dbReady()) return NextResponse.json({ error: "This link can't take enquiries right now." }, { status: 503 });
  if (!(await allowRequest(req, "outreach-lead", 8, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const token = typeof (raw as { token?: unknown })?.token === "string" ? (raw as { token: string }).token : "";
  try {
    const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
    const { data: link } = await db.from("crm_landing_links").select("id,organisation_id,status,expires_at,kind,gift_handle,gift_max_qty,qty_options,featured_handles").eq("token_hash", await hashToken(token)).maybeSingle();
    const st = linkState(link);
    if (st !== "ok" || !link) return NextResponse.json({ error: "This link is no longer valid. Reply to our email and we will help." }, { status: 409 });
    const p = parseLead(raw, link as Link & { id: string }); if (!p.ok) return NextResponse.json({ error: p.error }, { status: 400 });
    const v = p.value;
    if (v.kind === "gift_claim") { const { count } = await db.from("crm_leads").select("id", { count: "exact", head: true }).eq("link_id", link.id).eq("kind", "gift_claim"); if ((count ?? 0) >= 1) return NextResponse.json({ error: "A gift has already been requested on this link." }, { status: 409 }); }
    const { error } = await db.from("crm_leads").insert({ link_id: link.id, organisation_id: link.organisation_id, kind: v.kind, quantity: v.quantity, needed_by: v.neededBy, message: v.message || null, contact_name: v.name, contact_email: v.email, claim_address: v.address });
    if (error) { if ((error as { code?: string }).code === "23505") return NextResponse.json({ error: "A gift has already been requested on this link." }, { status: 409 }); throw error; }
    await db.from("crm_organisations").update({ status: "replied", updated_at: new Date().toISOString() }).eq("id", link.organisation_id).in("status", ["identified", "researched", "qualified", "contacted"]);
    await db.from("customer_events").insert({ type: "outreach_lead", payload: { linkId: link.id, kind: v.kind } });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
