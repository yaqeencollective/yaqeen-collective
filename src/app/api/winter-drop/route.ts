import { NextRequest, NextResponse } from "next/server";
import { renderEmail } from "@/lib/campaign-emails";
import { deliver } from "@/lib/email";
import { loadOverride } from "@/lib/email-overrides-load";
import site from "../../../../data/site.json";
import { collectingWinterWaitlist, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { legalApproved } from "@/lib/legal";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { PRIVACY, acceptsRegistration, hashToken, newDiscountCode, newToken, registrantDiscount, validateRegistration } from "@/lib/campaign";
import { loadCampaign } from "@/lib/campaign-config";

const MAX_BODY = 6_000;
const SAME = { ok: true } as const;

/**
 * Winter Drop registration (and any later product waitlist). Free, non-binding, no payment, no stock reserved, one service confirmation email on a NEW entry (never marketing).
 * - Closed until the existing customer-data switch is on (privacy and legal launch requirements); answers 503 with the support address.
 * - Server-side validation of every field, honeypot, per-IP rate limit, one row per email per campaign (database unique key).
 * - The answer is identical for a new and a repeated registration, so the form cannot reveal who is registered.
 * - Marketing consent is a separate, unticked box stored with the exact wording shown; it is never required.
 */
export async function POST(req: NextRequest) {
  if (!collectingWinterWaitlist() || !legalApproved()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });   // never collect personal data before the privacy notice is approved
  const text = await req.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let b: Record<string, unknown> | null = null;
  try { b = JSON.parse(text) as Record<string, unknown>; } catch { /* below */ }
  if (!b || typeof b !== "object" || (typeof b.website === "string" && b.website)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const c = await loadCampaign(b.campaign ?? "winter-drop");
  if (!c || !acceptsRegistration(c) || c.kind !== "product") return NextResponse.json({ error: "This waiting list is not open yet." }, { status: 404 });
  const today = new Date().toISOString().slice(0, 10);
  const v = validateRegistration(b, c, today);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Registration is opening soon. Please check back shortly." }, { status: 503 });
  if (!(await allowRequest(req, "winter_drop", 6, 900))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const r = v.record;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const now = new Date().toISOString();
    const unsub = newToken();
    const disc = registrantDiscount(c); const code = disc.enabled ? newDiscountCode() : null;   // one personal code per NEW registration; a repeat registration inserts nothing, so it can never mint a second one
    const { data: inserted, error } = await db.from("waitlist_entries").upsert({
      kind: "product", campaign: r.campaign, email: r.email, first_name: r.firstName, height_cm: r.heightCm, size: r.size, colour: r.colour, second_colour: r.secondColour,
      product_handle: c.productHandle, product_title: c.title, consent: r.consent, consent_text: r.consentText, consent_version: r.consentVersion, consent_at: r.consent ? now : null, privacy_version: PRIVACY.version,
      unsubscribe_token_hash: unsub.hash, ...(code && { discount_code: code, discount_pence: disc.pence }),
      ...(typeof b.intentToken === "string" && /^[a-f0-9]{32}$/.test(b.intentToken) ? { intent_token_hash: hashToken(b.intentToken) } : {}),
      source: r.source, utm: Object.keys(r.utm).length ? r.utm : null, ref_code: r.refCode, dedupe_key: r.dedupeKey, retention_until: r.retentionUntil,
    }, { onConflict: "email,dedupe_key", ignoreDuplicates: true }).select("id");
    if (error) throw error;
    const id = inserted?.[0]?.id as string | undefined;
    if (id) {
      await db.from("waitlist_events").insert([{ entry_id: id, campaign: r.campaign, kind: "registered", note: `source ${r.source}`, actor: "visitor" }, ...(r.consent ? [{ entry_id: id, campaign: r.campaign, kind: "consent_given", note: `marketing consent ticked, wording version ${r.consentVersion}`, actor: "visitor" }] : [])]);
      if (r.consent) {
        const { data } = await db.from("subscribers").upsert({ email: r.email, status: "pending", source: `campaign-${r.campaign}`, consent_text: r.consentText, consent_at: now }, { onConflict: "email", ignoreDuplicates: true }).select("id").maybeSingle();
        if (data) await db.from("consent_events").insert({ subscriber_id: data.id, action: "opt_in", text_shown: r.consentText, source: `campaign-${r.campaign}` });
      }
    }
    // Confirmation of the registration the visitor just made (a service email, not marketing). Only for a NEW entry, keyed so it can never double-send,
    // and best-effort: deliver() never throws and a failed email never fails the registration. States no price, discount or date (private founder settings).
    if (id) {
      try {
        const em = renderEmail("waitlist_confirmation", { firstName: r.firstName?.trim() || null, collection: c.title, colour: r.colour, size: r.size, discount: code ? { code, pence: disc.pence, standardPence: c.standardPence ?? null } : null, offerVerified: Boolean(c.redemptionEnabled && c.earlyAccessPence), offer: c.redemptionEnabled && c.earlyAccessPence ? { earlyAccessPence: c.earlyAccessPence } : null, override: await loadOverride("waitlist_confirmation"), unsubscribeUrl: `${(process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com").replace(/\/$/, "")}/winter-drop/unsubscribe/${unsub.token}` });
        if (em.ok) await deliver(db as never, "waitlist_confirmation", { to: r.email, subject: em.subject, text: em.text, html: em.html, replyTo: site.brand.supportEmail }, { dedupeKey: `winter_registration:${id}` });
      } catch { /* never block the registration */ }
    }
    return NextResponse.json(SAME);
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
