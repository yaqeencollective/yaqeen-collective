import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { parseEnquiry } from "@/lib/enquiry";
import { dbReady } from "@/lib/db-ready";
import { allowRequest } from "@/lib/rate-limit";
import { deliver } from "@/lib/email";
import { wholesaleAcknowledgement, adminAlert, SITE_BASE } from "@/lib/email-templates";
import site from "../../../../data/site.json";

/** Wholesale / partnership enquiry → `wholesale_enquiries` (its own pipeline; never added to the marketing list). */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const parsed = parseEnquiry(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: "Our enquiry form is opening soon. Please email support@yaqeencollective.com in the meantime." }, { status: 503 });
  if (!(await allowRequest(req, "enquiry", 5, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  const e = parsed.value;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { error } = await db.from("wholesale_enquiries").insert({
      name: e.name, organisation: e.organisation, email: e.email, audience: e.audience, products: e.products,
      quantity: e.quantity, needed_by: e.neededBy, notes: e.notes || null, marketing_opt_in: e.marketingOptIn,
    });
    if (error) throw error;
    await db.from("customer_events").insert({ type: "wholesale_enquiry", email: e.email, payload: { organisation: e.organisation, quantity: e.quantity } });
    // Acknowledge the enquiry and tell the owner. Best-effort: deliver() never throws, and a failed email never fails the enquiry.
    const ack = wholesaleAcknowledgement({ name: e.name, business: e.organisation });
    await deliver(db as never, "wholesale_ack", { to: e.email, subject: ack.subject, text: ack.text, html: ack.html, replyTo: site.brand.supportEmail }, { dedupeKey: `wholesale_ack:${e.email}:${e.organisation}:${e.quantity}` });
    const alert = adminAlert({ subject: `New trade enquiry: ${e.organisation}`, lines: [`${e.quantity} units, ${e.products.join(", ")}.`, e.neededBy ? `Needed by ${e.neededBy}.` : "No deadline given."], link: `${SITE_BASE}/admin/people` });
    await deliver(db as never, "admin_alert", { to: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail, subject: alert.subject, text: alert.text, html: alert.html }, { dedupeKey: `wholesale_alert:${e.email}:${e.organisation}:${e.quantity}` });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
