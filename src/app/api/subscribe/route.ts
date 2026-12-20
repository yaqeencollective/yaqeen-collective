import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { parseSubscribe } from "@/lib/newsletter";
import { getConfig } from "@/lib/content";
import { incentiveActive } from "@/lib/incentive";
import { issuanceReady, issueWelcomeCode } from "@/lib/welcome-code";
import { allowRequest } from "@/lib/rate-limit";

/**
 * Newsletter sign-up. Stores the contact as `pending` with the exact consent wording and an audit event;
 * a confirmation (double opt-in) email is sent once an email provider is connected (docs/ROADMAP.md).
 * Without Supabase credentials this answers 503 honestly rather than pretending to save.
 */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const parsed = parseSubscribe(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Sign-ups are opening soon. Please check back shortly." }, { status: 503 });
  }

  if (!(await allowRequest(req, "subscribe", 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const { newsletter } = await getConfig();
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { input } = parsed;
    const { data: existing } = await db.from("subscribers").select("id,status").eq("email", input.email).maybeSingle();
    // Never issue a second code to an existing contact (one welcome code per email).
    if (existing && existing.status !== "unsubscribed") return NextResponse.json({ ok: true, already: true });

    const row = { email: input.email, status: "pending", source: input.source, consent_text: newsletter.consentText, consent_at: new Date().toISOString(), unsubscribed_at: null };
    const { data, error } = await db.from("subscribers").upsert(row, { onConflict: "email" }).select("id").single();
    if (error || !data) throw error ?? new Error("no row");
    await db.from("consent_events").insert({ subscriber_id: data.id, action: "opt_in", text_shown: newsletter.consentText, source: input.source });
    await db.from("customer_events").insert({ type: "newsletter_signup", subscriber_id: data.id, email: input.email, payload: { source: input.source } });

    // First-order incentive: only when switched on, approved by the owner AND Stripe + Supabase are connected.
    let code: string | undefined;
    if (issuanceReady() && incentiveActive(newsletter.incentive)) {
      const issued = await issueWelcomeCode(newsletter.incentive.percent);
      if (issued) {
        const { error: codeErr } = await db.from("discount_codes").insert({ code: issued.code, subscriber_id: data.id, stripe_coupon_id: issued.couponId, expires_at: issued.expiresAt.toISOString() });
        if (!codeErr) {
          code = issued.code;
          await db.from("customer_events").insert({ type: "discount_issued", subscriber_id: data.id, email: input.email, payload: { percent: newsletter.incentive.percent } });
        }
      }
    }
    return NextResponse.json({ ok: true, ...(code && { code }) });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
