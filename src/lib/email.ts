/**
 * Email, provider-neutral. Nothing here assumes an account exists:
 * - every message is first written to `email_outbox` (so nothing is lost and the dashboard can see it);
 * - it is sent only when RESEND_API_KEY and EMAIL_FROM are both set (Resend REST over fetch, no SDK, no new dependency);
 * - otherwise the row is marked "skipped" with the reason. Callers must never tell a customer an email was sent unless `sent` is true.
 * Marketing mail needs the recipient's separate consent; the confirmation below is a plain acknowledgement of their own request.
 */
import type { WaitlistRecord } from "./waitlist";

export type OutboundEmail = { to: string; subject: string; text: string; html?: string; replyTo?: string };
export type DeliveryResult = { sent: boolean; status: "sent" | "failed" | "skipped"; providerId?: string; reason?: string };

export const emailConfigured = (env: Record<string, string | undefined> = process.env) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

/** The acknowledgement a person receives after joining a waiting list. Factual: what they asked for, and what happens next. */
export function waitlistConfirmation(r: Pick<WaitlistRecord, "kind" | "email" | "productTitle" | "colour" | "size" | "gift">): OutboundEmail {
  const lines: string[] = [];
  let subject: string;
  if (r.kind === "gift_box" && r.gift) {
    subject = "You are on the early access list for the Yaqeen gift box";
    lines.push("Thank you for your interest in a Yaqeen gift box. Here is what you chose:", "");
    for (const i of r.gift.items) lines.push(`- ${i.quantity} x ${i.title}${i.variantTitle && i.variantTitle !== "Default" ? ` (${i.variantTitle})` : ""}`);
    if (r.gift.message) lines.push("", `Your message: "${r.gift.message}"`);
    lines.push("", "No payment has been taken and nothing is reserved. Gift boxes are not on sale yet; we will write to you when they are.");
  } else {
    subject = `You are on the early access list: ${r.productTitle ?? "Yaqeen Collective"}`;
    const choice = [r.colour && `colour ${r.colour}`, r.size && `size ${r.size}`].filter(Boolean).join(", ");
    lines.push(`Thank you for your interest in ${r.productTitle ?? "this piece"}${choice ? ` (${choice})` : ""}.`, "", "No payment has been taken and nothing is reserved. This piece is not on sale yet; we will write to you when it is.");
  }
  lines.push("", "Yaqeen Collective");
  return { to: r.email, subject, text: lines.join("\n") };
}

type OutboxDb = { from: (t: string) => { insert: (row: Record<string, unknown>) => { select: (c: string) => { single: () => PromiseLike<{ data: { id: string } | null; error: unknown }> } }; update: (row: Record<string, unknown>) => { eq: (c: string, v: string) => PromiseLike<unknown> } } };

/** Queue, then send if a provider is configured. Never throws: a failed email must not fail a sign-up. */
export async function deliver(db: OutboxDb, template: string, mail: OutboundEmail, deps: { env?: Record<string, string | undefined>; fetchImpl?: typeof fetch; dedupeKey?: string } = {}): Promise<DeliveryResult> {
  const env = deps.env ?? process.env;
  const doFetch = deps.fetchImpl ?? fetch;
  let id: string | null = null;
  try {
    const { data, error } = await db.from("email_outbox").insert({ to_email: mail.to, template, payload: /^(order|shipping)_/.test(template) ? { subject: mail.subject } : { subject: mail.subject, text: mail.text }, status: "queued", ...(deps.dedupeKey && { dedupe_key: deps.dedupeKey }) }).select("id").single();
    // A message with this key is already queued or sent (e.g. Stripe retried the webhook): send nothing a second time.
    if (deps.dedupeKey && (error as { code?: string } | null)?.code === "23505") return { sent: false, status: "skipped", reason: "Already sent" };
    id = data?.id ?? null;
  } catch { /* outbox unavailable: carry on */ }
  const mark = async (patch: Record<string, unknown>) => { if (id) { try { await db.from("email_outbox").update(patch).eq("id", id); } catch { /* ignore */ } } };

  if (!emailConfigured(env)) {
    await mark({ status: "skipped", error: "No email provider configured" });
    return { sent: false, status: "skipped", reason: "No email provider configured" };
  }
  try {
    const res = await doFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text, ...(mail.html && { html: mail.html }), ...(mail.replyTo && { reply_to: mail.replyTo }) }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      await mark({ status: "failed", error: String(body.message ?? res.status).slice(0, 300) });
      return { sent: false, status: "failed", reason: `Provider answered ${res.status}` };
    }
    await mark({ status: "sent", provider_id: body.id ?? null, sent_at: new Date().toISOString() });
    return { sent: true, status: "sent", providerId: body.id };
  } catch (e) {
    await mark({ status: "failed", error: String((e as Error).message ?? e).slice(0, 300) });
    return { sent: false, status: "failed", reason: "Network error" };
  }
}
