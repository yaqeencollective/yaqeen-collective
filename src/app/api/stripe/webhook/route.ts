import { NextRequest, NextResponse } from "next/server";
import { getStripeServer } from "@/lib/stripe";
import { dbReady } from "@/lib/db-ready";
import { handleStripeEvent } from "@/lib/stripe-events";

/**
 * Stripe webhook: commits held stock and writes the order (with every gift box's components and message) when a session is paid,
 * and releases the hold when it expires. Inert until STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and a database are all configured:
 * it answers 503 and changes nothing. NOT yet exercised against live Stripe.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripe = await getStripeServer();
  if (!stripe || !secret || !dbReady()) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature." }, { status: 400 });
  const raw = await req.text();
  let event;
  try { event = stripe.webhooks.constructEvent(raw, sig, secret); } catch { return NextResponse.json({ error: "Invalid signature." }, { status: 400 }); }
  const { createServerClient } = await import("@/lib/supabase/server");
  const result = await handleStripeEvent(event as never, createServerClient() as never);
  // A failed commit is a 500 so Stripe retries; the commit is idempotent per Stripe session.
  if (result.error) return NextResponse.json({ error: result.error }, { status: 500 });
  return NextResponse.json({ received: true, action: result.action });
}
