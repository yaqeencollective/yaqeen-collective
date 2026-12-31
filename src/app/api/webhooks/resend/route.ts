import { NextRequest, NextResponse } from "next/server";
import { dbReady } from "@/lib/db-ready";
import { suppressionFor, verifySvix } from "@/lib/resend-webhook";

/**
 * Resend webhook: delivery events. Hard bounces and spam complaints suppress that address for marketing straight away (subscribers.status, plus an opt-out record for complaints).
 * The signature (Svix) is verified against the raw body first. Answers 503 until RESEND_WEBHOOK_SECRET and a database are configured, so Resend retries.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret || !dbReady()) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const raw = await req.text();
  if (!verifySvix(secret, { id: req.headers.get("svix-id"), timestamp: req.headers.get("svix-timestamp"), signature: req.headers.get("svix-signature") }, raw)) return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  let event: { type?: string; data?: { to?: string[] | string; email_id?: string; bounce?: { type?: string } } };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Bad body." }, { status: 400 }); }
  const act = suppressionFor(event);
  if (!act) return NextResponse.json({ received: true, action: "none" });
  const { createServerClient } = await import("@/lib/supabase/server");
  const db = createServerClient();
  try {
    const { data: sub } = await db.from("subscribers").select("id,status").eq("email", act.email).maybeSingle();
    if (sub && sub.status !== "unsubscribed") {
      await db.from("subscribers").update({ status: act.subscriberStatus, ...(act.subscriberStatus === "unsubscribed" ? { unsubscribed_at: new Date().toISOString() } : {}) }).eq("id", sub.id);
      if (act.optOut) await db.from("consent_events").insert({ subscriber_id: sub.id, action: "opt_out", channel: "email", text_shown: null, source: "resend_webhook" });
    }
    await db.from("audit_log").insert({ actor: "system:resend", action: "email_suppressed", subject: act.email.replace(/^(.).*(@.*)$/, "$1***$2"), detail: { reason: act.reason, known: Boolean(sub) } });
  } catch { return NextResponse.json({ error: "Processing failed." }, { status: 500 }); }
  return NextResponse.json({ received: true, action: "suppressed" });
}
