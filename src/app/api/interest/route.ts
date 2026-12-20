import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { EMAIL_RE } from "@/lib/newsletter";
import { getConfig } from "@/lib/content";
import { RAMADAN_INTERESTS } from "@/lib/interest";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";

const OPTIONS: readonly string[] = RAMADAN_INTERESTS;

/** Ramadan reserve: records product interest. Marketing consent is a SEPARATE explicit tick — interest alone never subscribes anyone. */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || (typeof b.website === "string" && b.website)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  const interests = (Array.isArray(b.interests) ? b.interests : []).filter((x): x is string => typeof x === "string" && OPTIONS.includes(x));
  if (!interests.length) return NextResponse.json({ error: "Choose at least one thing you're interested in." }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Registration is opening soon. Please check back shortly." }, { status: 503 });
  if (!(await allowRequest(req, "interest", 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { error } = await db.from("product_interest").upsert({ email, campaign: "ramadan", interests }, { onConflict: "email,campaign" });
    if (error) throw error;
    await db.from("customer_events").insert({ type: "ramadan_interest", email, payload: { interests } });
    if (b.consent === true) {
      const { newsletter } = await getConfig();
      const { data } = await db.from("subscribers").upsert({ email, status: "pending", source: "ramadan", consent_text: newsletter.consentText, consent_at: new Date().toISOString() }, { onConflict: "email", ignoreDuplicates: true }).select("id").maybeSingle();
      if (data) await db.from("consent_events").insert({ subscriber_id: data.id, action: "opt_in", text_shown: newsletter.consentText, source: "ramadan" });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
