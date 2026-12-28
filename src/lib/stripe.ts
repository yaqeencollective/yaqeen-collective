/** A pasted key often carries a trailing newline, spaces or quotes; Stripe then answers "Invalid API Key". */
export const cleanKey = (k: string) => k.trim().replace(/^["']|["']$/g, "").trim();
/** Non-secret facts about a configured key, for diagnosing a rejected one: its kind, length and whether it had stray whitespace. Never the key itself. */
export function keyShape(k: string | undefined) { const raw = k ?? ""; const c = cleanKey(raw); const kind = /^sk_test_/.test(c) ? "sk_test" : /^rk_test_/.test(c) ? "rk_test" : /^sk_live_/.test(c) ? "sk_live" : /^rk_live_/.test(c) ? "rk_live" : /^pk_/.test(c) ? "publishable" : /^whsec_/.test(c) ? "webhook_secret" : c ? "unrecognised" : "empty"; return { kind, length: c.length, strayWhitespace: raw !== c }; }
let stripeInstance: import("stripe").default | null = null;

export async function getStripeServer() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (stripeInstance) return stripeInstance;
  try {
    const Stripe = (await import("stripe")).default;
    stripeInstance = new Stripe(cleanKey(process.env.STRIPE_SECRET_KEY));
    return stripeInstance;
  } catch {
    return null;
  }
}
