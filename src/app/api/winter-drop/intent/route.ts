import { NextRequest, NextResponse } from "next/server";
import { collectingWinterWaitlist, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { legalApproved } from "@/lib/legal";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { hashToken } from "@/lib/campaign";

/**
 * Optional follow-up after registering: "Would you be interested in securing yours before general release?" (definite / maybe / wait).
 * A non-binding signal, never a payment or a reservation. The browser proves it is the same visitor with the random token it chose at
 * registration (only its hash is stored). The reply is the same whether or not an entry matched, so nothing about who registered leaks.
 */
const INTENTS = ["definite", "maybe", "wait"] as const;
export async function POST(req: NextRequest) {
  if (!collectingWinterWaitlist() || !legalApproved()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const text = await req.text(); if (text.length > 600) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let b: { token?: unknown; intent?: unknown } | null = null; try { b = JSON.parse(text); } catch { /* below */ }
  if (!b || typeof b.token !== "string" || !/^[a-f0-9]{32}$/.test(b.token) || !(INTENTS as readonly unknown[]).includes(b.intent)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Please try again shortly." }, { status: 503 });
  if (!(await allowRequest(req, "winter_drop_intent", 12, 900))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient(); const now = new Date().toISOString();
    const { data } = await db.from("waitlist_entries").update({ purchase_intent: b.intent as string, intent_at: now }).eq("intent_token_hash", hashToken(b.token)).eq("campaign", "winter-drop").is("erased_at", null).select("id");
    const id = (data as { id: string }[] | null)?.[0]?.id;
    if (id) await db.from("waitlist_events").insert({ entry_id: id, campaign: "winter-drop", kind: "status_change", note: `purchase intent: ${b.intent}`, actor: "visitor" });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Something went wrong." }, { status: 500 }); }
}
