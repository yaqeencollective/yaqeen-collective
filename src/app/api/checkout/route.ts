import { NextRequest, NextResponse } from "next/server";
import type { BagItem } from "@/context/bag-context";

export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json(
      { error: "Checkout is not yet configured. Please contact support@yaqeencollective.com" },
      { status: 503 },
    );
  }

  let stripe: import("stripe").default;
  try {
    const StripeModule = await import("stripe");
    stripe = new StripeModule.default(process.env.STRIPE_SECRET_KEY);
  } catch {
    return NextResponse.json(
      { error: "Payment processing is unavailable. Please run: npm install stripe" },
      { status: 503 },
    );
  }

  const body = await req.json() as { items: BagItem[] };
  const { items } = body;

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "No items provided" }, { status: 400 });
  }

  const lineItems = items.map((item: BagItem) => ({
    price_data: {
      currency: item.price.currencyCode.toLowerCase(),
      product_data: {
        name: item.productTitle,
        ...(item.variantTitle && { description: item.variantTitle }),
        ...(item.image?.url && { images: [item.image.url] }),
      },
      unit_amount: Math.round(Number(item.price.amount) * 100),
    },
    quantity: item.quantity,
  }));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: lineItems,
    mode: "payment",
    shipping_address_collection: {
      allowed_countries: ["GB", "US", "AU", "CA", "DE", "FR", "NL", "BE", "AE", "SA", "MY", "SG"],
    },
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          fixed_amount: { amount: 0, currency: "gbp" },
          display_name: "Free UK delivery",
          delivery_estimate: {
            minimum: { unit: "business_day", value: 2 },
            maximum: { unit: "business_day", value: 5 },
          },
        },
      },
      {
        shipping_rate_data: {
          type: "fixed_amount",
          fixed_amount: { amount: 695, currency: "gbp" },
          display_name: "Standard International",
          delivery_estimate: {
            minimum: { unit: "business_day", value: 7 },
            maximum: { unit: "business_day", value: 14 },
          },
        },
      },
    ],
    success_url: `${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/`,
    metadata: {
      source: "yaqeen-web",
    },
  });

  return NextResponse.json({ url: session.url });
}
