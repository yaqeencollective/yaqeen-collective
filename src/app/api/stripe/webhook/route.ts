import { NextRequest, NextResponse } from "next/server";
import { getStripeServer } from "@/lib/stripe";
import { dbReady } from "@/lib/db-ready";
import { handleStripeEvent } from "@/lib/stripe-events";
import { deliver } from "@/lib/email";
import { SITE_BASE } from "@/lib/email-templates";
import site from "../../../../../data/site.json";

/**
 * Stripe webhook: the ONLY place an order is created or stock is committed. The signature is verified against the raw body before anything
 * is read; processing is idempotent per event and per payment (see lib/stripe-events.ts). Answers 503 until STRIPE_SECRET_KEY,
 * STRIPE_WEBHOOK_SECRET and a database are all configured; a failed step answers 500 so Stripe retries (it retries for up to three days).
 */
export const runtime = "nodejs";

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
  const db = createServerClient();
  const result = await handleStripeEvent(event as never, {
    db: db as never,
    adminEmail: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail,
    siteUrl: SITE_BASE,
    mail: (template, to, mail, dedupeKey) => deliver(db as never, template, { to, subject: mail.subject, text: mail.text, html: mail.html, replyTo: site.brand.supportEmail }, { dedupeKey }),
  });
  if (result.error) return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  return NextResponse.json({ received: true, action: result.action });
}
