import { logEvent } from "@/lib/log";
import { keyShape } from "@/lib/stripe";
import { NextRequest, NextResponse } from "next/server";
import { stripeTestKeyOnProduction, stripeLiveKeyOffProduction, collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { getProducts } from "@/lib/commerce";
import { enquiriesOnly } from "@/lib/launch-flags";
import { buildCheckoutLines } from "@/lib/commerce/checkout";
import { getStripeServer } from "@/lib/stripe";
import { loadShippingConfigFresh, loadIntlConfigFresh, loadWeightsByHandle } from "@/lib/shipping-settings";
import { bagWeightG, quoteForBag } from "@/lib/intl-quote";
import { SERVICES, type Service } from "@/lib/intl-shipping";
import { stripeShipping } from "@/lib/shipping-config";
import { loadGiftConfig } from "@/lib/gifts/load";
import { dbReady } from "@/lib/db-ready";
import { SESSION_MINUTES, holdStock, releaseHold } from "@/lib/stock-hold";
import { allowRequest } from "@/lib/rate-limit";
import { automaticTaxOn, priceDataForTax, shippingOptionsForTax } from "@/lib/stripe-tax";
import { CHECKOUT_PAYMENT_METHODS, unexpectedMethods } from "@/lib/payment-methods";
import { checkoutBranding } from "@/lib/checkout-branding";
import { parseRefCode } from "@/lib/referral";
import { attributionMetadata } from "@/lib/attribution";
import { allocationLeft, canRedeem, DISCOUNT_CODE_RE, DISCOUNT_MESSAGES, earlyAccessLineOk, hashToken, normaliseDiscountCode, REDEEM_MESSAGES, registrantDiscount, TOKEN_RE } from "@/lib/campaign";
import { loadCampaign } from "@/lib/campaign-config";

const MAX_BODY = 40_000;

/**
 * Creates a Stripe Checkout Session. Everything the customer pays is decided HERE, from the catalogue, the gift configuration and the
 * shipping settings; the browser only supplies variant ids, quantities and a gift message. A tampered price, shipping amount, box total
 * or quantity cannot change what is charged. Never takes payment unless the order can also be recorded (database) and stock held.
 */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData() || stripeTestKeyOnProduction() || stripeLiveKeyOffProduction()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });   // checkoutIsLive also refuses a Stripe TEST key on the real site
  // Contingency mode: no payment is taken through the site at all.
  if (enquiriesOnly()) return NextResponse.json({ error: "Online ordering is paused. Please email support@yaqeencollective.com and we will help you." }, { status: 503 });
  if (!(await allowRequest(req, "checkout", 30, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const text = await req.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let body: { items?: unknown; bundles?: unknown; ref?: unknown; attribution?: unknown; destination?: unknown; earlyAccess?: unknown; discountCode?: unknown } | null = null;
  try { body = JSON.parse(text); } catch { /* handled below */ }
  // Validate and re-price first: a malformed or tampered request is a 4xx whether or not payments are connected.
  const products = await getProducts();
  const result = buildCheckoutLines(body?.items, products, { bundles: body?.bundles, gifts: await loadGiftConfig() });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  if (result.lines.some((l) => l.currency !== "gbp")) return NextResponse.json({ error: "This item cannot be bought in your currency." }, { status: 400 });

  const stripe = await getStripeServer();
  if (!stripe || !dbReady()) {
    // Without the database there is nowhere to hold stock or record the order, so payment is refused rather than taken blind.
    return NextResponse.json({ error: "Checkout is not yet available. Please contact support@yaqeencollective.com" }, { status: 503 });
  }

  // Winter Drop early access: a private, single-use link prices exactly one unit of the campaign product at the early access price. Every rule is
  // enforced here (the browser sends only the token): redemption switched on by the founder, link valid, not used, not already in progress.
  let eaEntry: string | null = null;
  if (body?.earlyAccess !== undefined && body?.earlyAccess !== null) {
    const camp = await loadCampaign("winter-drop"); const tok = typeof body.earlyAccess === "string" ? body.earlyAccess : "";
    if (!camp || camp.kind !== "product" || !TOKEN_RE.test(tok)) return NextResponse.json({ error: "This early access link is not valid." }, { status: 400 });
    if (!(camp.redemptionEnabled && camp.state === "exclusive_preorder") || !camp.earlyAccessPence) return NextResponse.json({ error: REDEEM_MESSAGES.disabled }, { status: 409 });
    if (!earlyAccessLineOk(result.lines, products, camp.productHandle, camp.perCustomerLimit)) return NextResponse.json({ error: "Early access is for one item only." }, { status: 400 });
    const { createServerClient } = await import("@/lib/supabase/server");
    const adb = createServerClient();
    const { data: e } = await adb.from("waitlist_entries").select("id,email,status,campaign,redeem_expires_at,redeemed_at,redeem_started_at").eq("invite_token_hash", hashToken(tok)).maybeSingle();
    if (!e || e.campaign !== camp.key) return NextResponse.json({ error: "This early access link is not valid." }, { status: 400 });
    const can = canRedeem(e, camp, new Date());
    if (!can.ok) return NextResponse.json({ error: REDEEM_MESSAGES[can.reason] }, { status: 409 });
    const cutoff = new Date(Date.now() - 45 * 60_000).toISOString();
    if (camp.allocationUnits !== null) {
      const { count: done } = await adb.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("campaign", camp.key).not("redeemed_at", "is", null);
      const { count: live } = await adb.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("campaign", camp.key).is("redeemed_at", null).gte("redeem_started_at", cutoff);
      if (!allocationLeft(camp, (done ?? 0) + (live ?? 0))) return NextResponse.json({ error: REDEEM_MESSAGES.sold_out }, { status: 409 });
    }
    const { data: claimed } = await adb.from("waitlist_entries").update({ redeem_started_at: new Date().toISOString() }).eq("id", e.id).is("redeemed_at", null).or(`redeem_started_at.is.null,redeem_started_at.lt.${cutoff}`).select("id");
    if (!claimed?.length) return NextResponse.json({ error: REDEEM_MESSAGES.in_progress }, { status: 409 });
    eaEntry = e.id as string;
    result.lines[0].unitAmountPence = camp.earlyAccessPence as number;
  }
  let discEntry: string | null = null;   // a registrant's personal code claimed for this checkout (single use)
  const releaseEa = async () => {
    try {
      const { createServerClient } = await import("@/lib/supabase/server");
      if (eaEntry) await createServerClient().from("waitlist_entries").update({ redeem_started_at: null }).eq("id", eaEntry).is("redeemed_at", null);
      if (discEntry) await createServerClient().from("waitlist_entries").update({ discount_started_at: null }).eq("id", discEntry).is("discount_redeemed_at", null);
    } catch { /* the 45 minute window frees it */ }
  };

  // Paid pre-orders: any line whose product has pre-order switched on. Allowed only while the founder has opened the pre-order state with a price and a
  // CONFIRMED delivery date, and priced here from the dashboard price (never from the browser). Without the opening, such a basket is refused.
  const preVariants = new Set(products.filter((p) => p.preorderEnabled).flatMap((p) => p.variants.map((v) => v.id)));
  const isPreorder = result.lines.some((l) => l.variantId && preVariants.has(l.variantId));
  let preorderNote: string | null = null;
  if (isPreorder) {
    const camp = await loadCampaign("winter-drop");
    const preHandles = new Set(products.filter((p) => p.preorderEnabled).map((p) => p.handle));
    // An early-access link (already validated above: state exclusive_preorder, switch on, link valid) buys the same garment at the early-access price, so it
    // passes this gate in the exclusive state. Every other pre-order needs the open state and the dashboard price. Any refusal frees the link claim.
    const stateOk = eaEntry ? camp?.state === "exclusive_preorder" : camp?.state === "preorder_open";
    if (!camp || !stateOk || !camp.redemptionEnabled || (!eaEntry && !camp.preorderPence) || !camp.productHandle || !preHandles.has(camp.productHandle)) { await releaseEa(); return NextResponse.json({ error: "Pre-orders are not open yet." }, { status: 409 }); }
    if (result.lines.some((l) => l.variantId && preVariants.has(l.variantId) && l.quantity > camp.perCustomerLimit)) { await releaseEa(); return NextResponse.json({ error: "That is more than one order can include." }, { status: 400 }); }
    const campVariants = new Set(products.find((p) => p.handle === camp.productHandle)!.variants.map((v) => v.id));
    if (!eaEntry) for (const l of result.lines) if (l.variantId && campVariants.has(l.variantId)) l.unitAmountPence = camp.preorderPence as number;
    const when = camp.datesConfirmed && camp.countdownAt ? `Estimated delivery from ${new Date(camp.countdownAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.` : "We will email you the delivery date as soon as it is confirmed.";
    preorderNote = `Pre-order. ${when} Refundable under our returns policy.`;
  }

  let discPence = 0;
  // Registration reward: a personal single-use code takes the founder-set amount (default £5) off ONE unit of the campaign product at its STANDARD price.
  // Never on pre-order pricing, never with an early-access link, never with a Stripe promotion code. Every rule is enforced here (the browser sends only the code).
  const codeText = normaliseDiscountCode(body?.discountCode);
  if (body?.discountCode !== undefined && body?.discountCode !== null && body?.discountCode !== "") {
    const camp = await loadCampaign("winter-drop");
    if (!DISCOUNT_CODE_RE.test(codeText) || !camp) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.invalid }, { status: 400 }); }
    if (!(await allowRequest(req, "discount_code", 12, 900))) { await releaseEa(); return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 }); }
    const disc = registrantDiscount(camp);
    if (!disc.enabled) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.off }, { status: 409 }); }
    if (isPreorder || eaEntry) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.preorder }, { status: 409 }); }
    const campVariants = new Set((products.find((p) => p.handle === camp.productHandle)?.variants ?? []).map((v) => v.id));
    const campLines = result.lines.filter((l) => l.variantId && campVariants.has(l.variantId));
    if (campLines.length !== 1 || campLines[0].quantity !== 1) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.not_for_basket }, { status: 400 }); }
    const { createServerClient } = await import("@/lib/supabase/server");
    const adb = createServerClient();
    const { data: e } = await adb.from("waitlist_entries").select("id,campaign,erased_at,discount_pence,discount_redeemed_at").eq("discount_code", codeText).maybeSingle();
    if (!e || e.campaign !== camp.key || e.erased_at) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.invalid }, { status: 400 }); }
    if (e.discount_redeemed_at) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.used }, { status: 409 }); }
    const cutoff = new Date(Date.now() - 45 * 60_000).toISOString();
    const { data: claimedCode } = await adb.from("waitlist_entries").update({ discount_started_at: new Date().toISOString() }).eq("id", e.id).is("discount_redeemed_at", null).or(`discount_started_at.is.null,discount_started_at.lt.${cutoff}`).select("id");
    if (!claimedCode?.length) { await releaseEa(); return NextResponse.json({ error: DISCOUNT_MESSAGES.in_progress }, { status: 409 }); }
    discEntry = e.id as string;
    const off = Math.min(Number(e.discount_pence ?? disc.pence), campLines[0].unitAmountPence);
    campLines[0].unitAmountPence -= off;
    discPence = off;
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
  const subtotal = result.lines.reduce((s, l) => s + l.unitAmountPence * l.quantity, 0);
  // The old flat "international" option is retired: abroad is priced per destination, weight and service below. UK checkout is UK only.
  let ship = stripeShipping({ ...(await loadShippingConfigFresh()), countries: ["GB"], internationalPriceGBP: null }, subtotal);
  // Outside the UK the customer picked a destination and a service in the bag; the price is recomputed here from weight and the founder's rate tables.
  const dest = body?.destination as { country?: unknown; service?: unknown } | undefined;
  const destCountry = typeof dest?.country === "string" ? dest.country.toUpperCase() : "GB";
  let intlNote: Record<string, string> = {};
  if (destCountry !== "GB") {
    const service = SERVICES.find((s) => s === dest?.service) as Service | undefined;
    if (!service) return NextResponse.json({ error: "Choose a delivery service." }, { status: 400 });
    const icfg = await loadIntlConfigFresh();
    const w = bagWeightG(icfg, products, result.demand, result.bundles.length > 0, await loadWeightsByHandle());
    const q = quoteForBag(icfg, destCountry, service, w);
    if (!q.ok) return NextResponse.json({ error: q.message }, { status: 409 });
    const uk = ship.expected;
    ship = {
      allowedCountries: [destCountry],
      options: [{ shipping_rate_data: { type: "fixed_amount" as const, fixed_amount: { amount: q.amountPence, currency: "gbp" }, display_name: `${q.label} to ${icfg.countries[destCountry].name}` } }],
      expected: { ...uk, internationalPence: q.amountPence, allowedCountries: [destCountry], intl: { service, zone: q.zone, weightG: q.weightG, bandMaxG: q.bandMaxG, postagePence: q.postagePence } },
    } as typeof ship;
    intlNote = { ship_service: service, ship_zone: q.zone, ship_weight_g: String(q.weightG), ship_postage_pence: String(q.postagePence) };
  }

  // Stock is held (all-or-nothing, shared across single items and gift boxes) before the customer pays.
  const held = await holdStock(result, subtotal, { ...ship.expected, ...(eaEntry && { earlyAccess: { entry: eaEntry } }), ...(discEntry && { registrantDiscount: { entry: discEntry, pence: discPence } }), ...(isPreorder && preorderNote && { preorder: { note: preorderNote } }) }, undefined, { preorder: isPreorder });
  if (!held.ok) { await releaseEa(); return NextResponse.json({ error: held.error }, { status: held.status }); }

  const creatorCode = parseRefCode(body?.ref);
  const tax = automaticTaxOn();
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // payment_method_types no longer exists (API 2026-09-30). The allowlist makes Stripe offer ONLY cards (Apple Pay / Google Pay), Link and
      // Revolut Pay, whatever the Dashboard says; every one confirms at payment time, so the 45-minute stock hold and the webhook are unaffected.
      allowed_payment_method_types: [...CHECKOUT_PAYMENT_METHODS],
      branding_settings: checkoutBranding(),
      locale: "en",
      // Stripe defaults Adaptive Pricing ON, which can show buyers a converted currency. Prices here are server-computed GBP and the webhook checks the paid GBP total.
      adaptive_pricing: { enabled: false },
      // Welcome codes are single-use + first-order-only (Stripe); the 10% incentive stays off until approved. Campaign prices (early access, pre-order) are final and never stack with a code.
      allow_promotion_codes: !eaEntry && !isPreorder && !discEntry,
      phone_number_collection: { enabled: true },
      client_reference_id: held.ref,
      ...(preorderNote && { custom_text: { submit: { message: preorderNote } } }),
      expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
      line_items: result.lines.map((l) => ({
        quantity: l.quantity,
        price_data: priceDataForTax({
          currency: l.currency,
          unit_amount: l.unitAmountPence,
          product_data: { name: l.name, ...(l.description && { description: l.description }), ...(l.image && { images: [l.image] }), metadata: { variant_id: l.variantId } },
        }, tax),
      })),
      shipping_address_collection: { allowed_countries: ship.allowedCountries as never },
      shipping_options: shippingOptionsForTax(ship.options, tax),
      ...(tax && { automatic_tax: { enabled: true } }),
      payment_intent_data: { metadata: { hold_ref: held.ref, source: "yaqeen-web" } },
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/cart`,
      metadata: { source: "yaqeen-web", hold_ref: held.ref, ...(isPreorder && { preorder: "1" }), ...(eaEntry && { ea_entry: eaEntry }), ...(discEntry && { disc_entry: discEntry, disc_pence: String(discPence) }), ...intlNote, ...(creatorCode && { creator_code: creatorCode }), ...attributionMetadata(body?.attribution) },   // only a credit: the webhook checks it names an agreed creator
    }, { idempotencyKey: `checkout-${held.ref}` });   // a retried request can never create a second session for the same hold
    // Defence in depth: if Stripe returned any method we did not ask for, do not let the customer pay with it. Fail closed and free the stock.
    const stray = unexpectedMethods(session.payment_method_types);
    if (stray.length || !session.url) {
      await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
      await releaseHold(held.ref); await releaseEa();
      return NextResponse.json({ error: "We couldn't start checkout. Please try again in a moment." }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch (e) {
    // Record WHY Stripe refused (type, code and a redacted message; never a key) so a failed start is diagnosable from the runtime logs.
    const se = e as { type?: string; code?: string; message?: string };
    logEvent("error", "checkout.session_failed", { type: se.type ?? "unknown", code: se.code ?? null, keyKind: keyShape(process.env.STRIPE_SECRET_KEY).kind, keyLen: keyShape(process.env.STRIPE_SECRET_KEY).length, keyStray: keyShape(process.env.STRIPE_SECRET_KEY).strayWhitespace, message: String(se.message ?? "").replace(/\b(sk|rk|pk|whsec)_[A-Za-z0-9_*]+/g, "[redacted]").slice(0, 240) });
    await releaseHold(held.ref); await releaseEa();
    return NextResponse.json({ error: "We couldn't start checkout. Please try again in a moment." }, { status: 502 });
  }
}
