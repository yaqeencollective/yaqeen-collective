import { shippingSettings } from "@/lib/settings";
import { NextRequest, NextResponse } from "next/server";
import { getProducts } from "@/lib/commerce";
import { buildCheckoutLines } from "@/lib/commerce/checkout";
import { getStripeServer } from "@/lib/stripe";
import { ukShippingRate } from "@/lib/shipping";
import { loadGiftConfig } from "@/lib/gifts/load";
import { dbReady } from "@/lib/db-ready";
import { holdStock, releaseHold } from "@/lib/stock-hold";

export async function POST(req: NextRequest) {
  // Validate and re-price from the catalogue first: a malformed or tampered request is a 400 whether or not payments are connected.
  const body = (await req.json().catch(() => null)) as { items?: unknown; bundles?: unknown } | null;
  const result = buildCheckoutLines(body?.items, await getProducts(), { bundles: body?.bundles, gifts: await loadGiftConfig() });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });

  const stripe = await getStripeServer();
  if (!stripe) {
    return NextResponse.json(
      { error: "Checkout is not yet available. Please contact support@yaqeencollective.com" },
      { status: 503 },
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";

  const subtotal = result.lines.reduce((s, l) => s + l.unitAmountPence * l.quantity, 0);
  const uk = ukShippingRate(subtotal, shippingSettings().freeThresholdGBP, shippingSettings().ukStandardPriceGBP);

  // With a database connected, stock is held (all-or-nothing, shared across single items and gift boxes) before the customer pays.
  let hold: string | null = null;
  if (dbReady()) {
    const held = await holdStock(result, subtotal);
    if (!held.ok) return NextResponse.json({ error: held.error }, { status: held.status });
    hold = held.ref;
  }

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      allow_promotion_codes: true, // welcome codes are single-use + first-order-only, enforced by Stripe
      line_items: result.lines.map((l) => ({
        quantity: l.quantity,
        price_data: {
          currency: l.currency,
          unit_amount: l.unitAmountPence,
          product_data: {
            name: l.name,
            ...(l.description && { description: l.description }),
            ...(l.image && { images: [l.image] }),
            metadata: { variant_id: l.variantId },
          },
        },
      })),
      shipping_address_collection: {
        allowed_countries: ["GB", "US", "AU", "CA", "DE", "FR", "NL", "BE", "AE", "SA", "MY", "SG"],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            fixed_amount: { amount: uk.amountPence, currency: "gbp" },
            display_name: `${uk.label} (UK addresses only)`,
            delivery_estimate: { minimum: { unit: "business_day", value: 2 }, maximum: { unit: "business_day", value: 5 } },
          },
        },
        {
          shipping_rate_data: {
            type: "fixed_amount",
            fixed_amount: { amount: 695, currency: "gbp" },
            display_name: "Standard International (outside the UK)",
            delivery_estimate: { minimum: { unit: "business_day", value: 7 }, maximum: { unit: "business_day", value: 14 } },
          },
        },
      ],
      success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/cart`,
      metadata: { source: "yaqeen-web", ...(hold && { hold_ref: hold }) },
    });
    return NextResponse.json({ url: session.url });
  } catch {
    if (hold) await releaseHold(hold);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again in a moment." }, { status: 502 });
  }
}
