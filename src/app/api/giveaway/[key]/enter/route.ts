import { NextRequest, NextResponse } from "next/server";
import { EMAIL_RE } from "@/lib/newsletter";
import { cleanName, cleanText, giveawayIsOpen, newEntryReference } from "@/lib/community";
import { allowRequest } from "@/lib/rate-limit";
import { collectingInterest, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";

/** Free entry. Needs only an email address. Marketing consent is a separate, optional tick handled by /api/subscribe; it is never a condition of entry. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  if (!collectingInterest()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const { key } = await ctx.params;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || (typeof b.website === "string" && b.website)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (b.eligible !== true) return NextResponse.json({ error: "Please confirm you meet the eligibility conditions." }, { status: 400 });
  if (!(await allowRequest(req, "giveaway", 8, 900))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "Entries are opening soon." }, { status: 503 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server"); const db = createServerClient();
    const { data: g } = await db.from("giveaways").select("id,status,opens_at,closes_at,prize,prize_confirmed,terms,approved_at,entry_mode").eq("key", key).maybeSingle();
    if (!g) return NextResponse.json({ error: "This giveaway is not available." }, { status: 404 });
    if ((g as { entry_mode?: string }).entry_mode === "admin") return NextResponse.json({ error: "Entries for this giveaway are taken by direct message on Instagram." }, { status: 409 });
    if (!giveawayIsOpen(g)) return NextResponse.json({ error: "This giveaway is not open for entries." }, { status: 409 });
    const reference = newEntryReference();
    const { data: row, error } = await db.from("giveaway_entries").insert({ giveaway_id: g.id, reference, email, first_name: cleanName(b.firstName), route: "web", ig_handle: cleanText(b.igHandle), status: "valid", marketing_consent: b.marketing === true }).select("reference").single();
    if (error) {
      if ((error as { code?: string }).code === "23505") return NextResponse.json({ ok: true, duplicate: true });   // one entry per person; no second chance, no leak of anyone else's data
      throw error;
    }
    return NextResponse.json({ ok: true, reference: row?.reference ?? reference });
  } catch { return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
