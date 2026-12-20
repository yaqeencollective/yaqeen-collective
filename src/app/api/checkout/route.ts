import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { getProducts } from "@/lib/commerce";
import { enquiriesOnly } from "@/lib/launch-flags";
import { buildCheckoutLines } from "@/lib/commerce/checkout";
import { getStripeServer } from "@/lib/stripe";
import { loadShippingConfigFresh } from "@/lib/shipping-settings";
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

const MAX_BODY = 40_000;

/**
 * Creates a Stripe Checkout Session. Everything the customer pays is decided HERE, from the catalogue, the gift configuration and the
 * shipping settings; the browser only supplies variant ids, quantities and a gift message. A tampered price, shipping amount, box total
 * or quantity cannot change what is charged. Never takes payment unless the order can also be recorded (database) and stock held.
 */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  // Contingency mode: no payment is taken through the site at all.
  if (enquiriesOnly()) return NextResponse.json({ error: "Online ordering is paused. Please email support@yaqeencollective.com and we will help you." }, { status: 503 });
  if (!(await allowRequest(req, "checkout", 30, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const text = await req.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let body: { items?: unknown; bundles?: unknown; ref?: unknown; attribution?: unknown } | null = null;
  try { body = JSON.parse(text); } catch { /* handled below */ }
  // Validate and re-price first: a malformed or tampered request is a 4xx whether or not payments are connected.
  const result = buildCheckoutLines(body?.items, await getProducts(), { bundles: body?.bundles, gifts: await loadGiftConfig() });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  if (result.lines.some((l) => l.currency !== "gbp")) return NextResponse.json({ error: "This item cannot be bought in your currency." }, { status: 400 });

  const stripe = await getStripeServer();
  if (!stripe || !dbReady()) {
    // Without the database there is nowhere to hold stock or record the order, so payment is refused rather than taken blind.
    return NextResponse.json({ error: "Checkout is not yet available. Please contact support@yaqeencollective.com" }, { status: 503 });
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
  const subtotal = result.lines.reduce((s, l) => s + l.unitAmountPence * l.quantity, 0);
  const ship = stripeShipping(await loadShippingConfigFresh(), subtotal);

  // Stock is held (all-or-nothing, shared across single items and gift boxes) before the customer pays.
  const held = await holdStock(result, subtotal, ship.expected);
  if (!held.ok) return NextResponse.json({ error: held.error }, { status: held.status });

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
      allow_promotion_codes: true, // welcome codes are single-use + first-order-only, enforced by Stripe; the 10% incentive stays off until approved
      phone_number_collection: { enabled: true },
      client_reference_id: held.ref,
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
      metadata: { source: "yaqeen-web", hold_ref: held.ref, ...(creatorCode && { creator_code: creatorCode }), ...attributionMetadata(body?.attribution) },   // only a credit: the webhook checks it names an agreed creator
    }, { idempotencyKey: `checkout-${held.ref}` });   // a retried request can never create a second session for the same hold
    // Defence in depth: if Stripe returned any method we did not ask for, do not let the customer pay with it. Fail closed and free the stock.
    const stray = unexpectedMethods(session.payment_method_types);
    if (stray.length || !session.url) {
      await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
      await releaseHold(held.ref);
      return NextResponse.json({ error: "We couldn't start checkout. Please try again in a moment." }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch {
    await releaseHold(held.ref);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again in a moment." }, { status: 502 });
  }
}
