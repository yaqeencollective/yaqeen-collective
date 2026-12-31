import { createHmac, timingSafeEqual } from "node:crypto";
/** Resend (Svix) webhook verification and the suppression each event causes. Pure and unit-tested; the route does the database work. */
export function verifySvix(secret: string, headers: { id: string | null; timestamp: string | null; signature: string | null }, body: string, now = Date.now()): boolean {
  if (!headers.id || !headers.timestamp || !headers.signature || !secret) return false;
  const ts = Number(headers.timestamp); if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return false;   // replay window: five minutes
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${headers.id}.${headers.timestamp}.${body}`).digest();
  return headers.signature.split(" ").some((part) => {
    const [v, sig] = part.split(","); if (v !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64"); return got.length === expected.length && timingSafeEqual(got, expected);
  });
}
export type SuppressionAction = { email: string; subscriberStatus: "bounced" | "unsubscribed"; reason: string; optOut: boolean } | null;
/** Hard bounces and spam complaints suppress marketing to that address immediately. Soft or transient bounces, delays and deliveries do not. */
export function suppressionFor(event: { type?: string; data?: { to?: string[] | string; bounce?: { type?: string; subType?: string } } }): SuppressionAction {
  const to = Array.isArray(event.data?.to) ? event.data?.to[0] : event.data?.to; if (!to) return null; const email = to.trim().toLowerCase();
  if (event.type === "email.complained") return { email, subscriberStatus: "unsubscribed", reason: "spam complaint", optOut: true };
  if (event.type === "email.bounced") { const t = (event.data?.bounce?.type ?? "").toLowerCase(); if (t === "permanent" || t === "hard") return { email, subscriberStatus: "bounced", reason: "hard bounce", optOut: false }; }
  return null;
}
