import { NextRequest, NextResponse } from "next/server";
import { collectingInterest, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { parseSubscribe } from "@/lib/newsletter";
import { getConfig } from "@/lib/content";
import { incentiveActive } from "@/lib/incentive";
import { issuanceReady, issueWelcomeCode } from "@/lib/welcome-code";
import { allowRequest } from "@/lib/rate-limit";
import { COMMUNITY_CONSENT } from "@/lib/community";
import { parseCommunityExtras } from "@/lib/subscribe-input";
import { loadCommunityConfig } from "@/lib/community-config";
import { renderEmail } from "@/lib/campaign-emails";
import { deliver } from "@/lib/email";
import site from "../../../../data/site.json";

/**
 * Newsletter sign-up. Stores the contact as `pending` with the exact consent wording and an audit event;
 * a confirmation (double opt-in) email is sent once an email provider is connected (docs/ROADMAP.md).
 * Without Supabase credentials this answers 503 honestly rather than pretending to save.
 */
export async function POST(req: NextRequest) {
  if (!collectingInterest()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const raw = await req.json().catch(() => null);
  const parsed = parseSubscribe(raw);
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

    // Community details (all optional). The wording stored is exactly the wording shown: the community form shows COMMUNITY_CONSENT, the older forms show the dashboard text.
    const extra = parseCommunityExtras((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>);
    const wording = (raw as { consentVersion?: unknown } | null)?.consentVersion === COMMUNITY_CONSENT.version ? COMMUNITY_CONSENT.text : newsletter.consentText;
    const row = { email: input.email, status: "pending", source: input.source, consent_text: wording, consent_version: wording === COMMUNITY_CONSENT.text ? COMMUNITY_CONSENT.version : null, consent_at: new Date().toISOString(), unsubscribed_at: null,
      ...(extra.firstName && { first_name: extra.firstName }), ...(extra.interests.length && { interests: extra.interests }), ...(extra.refCode && { ref_code: extra.refCode }), ...(Object.keys(extra.utm).length && { utm: { ...extra.utm, ...(extra.campaign && { campaign: extra.campaign }) } }) };
    const { data, error } = await db.from("subscribers").upsert(row, { onConflict: "email" }).select("id,confirm_token,unsubscribe_token").single();
    if (error || !data) throw error ?? new Error("no row");
    await db.from("consent_events").insert({ subscriber_id: data.id, action: "opt_in", text_shown: wording, source: input.source });
    // One confirmation email (double opt-in): marketing starts only after the person taps the link. Best-effort; a failed email never fails the sign-up.
    try {
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com").replace(/\/$/, "");
      const cfg = await loadCommunityConfig();
      const em = renderEmail("community_confirmation", { firstName: extra.firstName, link: `${siteUrl}/community/confirm/${data.confirm_token}`, preferencesUrl: `${siteUrl}/community/preferences/${data.unsubscribe_token}`, whatsappUrl: cfg.whatsappChannelUrl, unsubscribeUrl: `${siteUrl}/community/preferences/${data.unsubscribe_token}` });
      if (em.ok) await deliver(db as never, "community_confirmation", { to: input.email, subject: em.subject, text: em.text, html: em.html, replyTo: site.brand.supportEmail }, { dedupeKey: `community_confirm:${data.id}:${new Date().toISOString().slice(0, 10)}` });
    } catch { /* never block the sign-up */ }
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
