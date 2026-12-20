import { NextRequest, NextResponse } from "next/server";
import { collectingCustomerData, DATA_CLOSED_MESSAGE } from "@/lib/launch-flags";
import { dbReady } from "@/lib/db-ready";
import { parseContact } from "@/lib/contact";
import { allowRequest } from "@/lib/rate-limit";
import { contactAcknowledgement, adminAlert, SITE_BASE } from "@/lib/email-templates";
import { deliver } from "@/lib/email";
import { logEvent } from "@/lib/log";
import site from "../../../../data/site.json";

const MAX_BODY = 8_000;

/** Contact form → `contact_messages`, an acknowledgement to the sender and an alert to the owner. 503 without a database; never claims an email was sent. */
export async function POST(req: NextRequest) {
  if (!collectingCustomerData()) return NextResponse.json({ error: DATA_CLOSED_MESSAGE }, { status: 503 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "Invalid request." }, { status: 413 });
  let body: unknown = null;
  try { body = JSON.parse(raw); } catch { /* handled by the parser */ }
  const parsed = parseContact(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!dbReady()) return NextResponse.json({ error: `Our contact form is opening soon. Please email ${site.brand.supportEmail} in the meantime.` }, { status: 503 });
  if (!(await allowRequest(req, "contact", 5, 600))) return NextResponse.json({ error: "Too many messages. Please wait a few minutes and try again." }, { status: 429 });
  const m = parsed.value;
  try {
    const { createServerClient } = await import("@/lib/supabase/server");
    const db = createServerClient();
    const { data, error } = await db.from("contact_messages").insert({ name: m.name, email: m.email, topic: m.topic, order_ref: m.orderRef, message: m.message }).select("id").single();
    if (error || !data) throw error ?? new Error("no row");
    const ack = contactAcknowledgement({ name: m.name, message: m.message });
    await deliver(db as never, "contact_ack", { to: m.email, subject: ack.subject, text: ack.text, html: ack.html, replyTo: site.brand.supportEmail }, { dedupeKey: `contact_ack:${data.id}` });
    const alert = adminAlert({ subject: `New message from the website (${m.topic})`, lines: [m.orderRef ? `Order reference: ${m.orderRef}` : "No order reference.", "Open the dashboard to read and reply."], link: `${SITE_BASE}/admin/people` });
    await deliver(db as never, "admin_alert", { to: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail, subject: alert.subject, text: alert.text, html: alert.html }, { dedupeKey: `contact_alert:${data.id}` });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logEvent("error", "contact.failed", { error: (e as Error).message });
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
