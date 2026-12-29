/** Pure helpers for newsletter sign-up (unit-tested). */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type SubscribeInput = { email: string; consent: true; source: string };
export type SubscribeResult = { ok: true; input: SubscribeInput } | { ok: false; error: string };

const SOURCES = ["footer", "home", "landing", "prompt", "checkout", "account", "cart", "winter", "restock", "community", "qr", "social", "order", "product", "giveaway", "whatsapp"];

export function parseSubscribe(raw: unknown): SubscribeResult {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  // Honeypot: real people never fill the hidden "website" field.
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: false, error: "Invalid request." };
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (b.consent !== true) return { ok: false, error: "Please tick the box to confirm you'd like to hear from us." };
  const source = typeof b.source === "string" && SOURCES.includes(b.source) ? b.source : "footer";
  return { ok: true, input: { email, consent: true, source } };
}

/** Cooldown check for the sign-up prompt (days since it was last shown/dismissed). */
export function promptDue(lastShownMs: number | null, nowMs: number, cooldownDays: number): boolean {
  if (!lastShownMs) return true;
  return nowMs - lastShownMs >= cooldownDays * 86_400_000;
}
