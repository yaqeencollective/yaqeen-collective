/**
 * Provider-neutral customer lifecycle events (UK GDPR / PECR aware).
 *
 * Rules baked into the design:
 *  • Anonymous behavioural events (page/product views) are recorded ONLY after analytics consent,
 *    keyed to a random first-party id — never fingerprinted, never joined to an email without a lawful basis.
 *  • Events tied to a known customer (purchase, checkout started while signed in / entered email) are
 *    recorded under the contract/legitimate-interest basis for service messages; MARKETING sends additionally
 *    require an explicit `marketing` consent on the subscriber.
 *  • Every send path must check `subscribers.status = 'subscribed'` and include an unsubscribe link.
 *
 * Nothing here talks to a vendor. A `CrmProvider` adapter (Brevo / Klaviyo / HubSpot / plain Resend + Supabase)
 * subscribes to the same events — see docs/ROADMAP.md for the evaluation and recommendation.
 */

export type CustomerEvent =
  | { type: "newsletter_signup"; email: string; source: string }
  | { type: "first_visit"; anonId: string }
  | { type: "product_viewed"; handle: string; anonId?: string; email?: string }
  | { type: "added_to_bag"; handle: string; variantId: string; anonId?: string; email?: string }
  | { type: "checkout_started"; email?: string; value: number; items: number }
  | { type: "purchase_completed"; email: string; orderId: string; value: number; items: number; firstOrder: boolean }
  | { type: "returning_customer"; email: string }
  | { type: "repeat_purchase"; email: string; orderCount: number }
  | { type: "customer_inactive"; email: string; daysSinceLastOrder: number }
  | { type: "discount_redeemed"; email?: string; code: string }
  | { type: "back_in_stock_interest"; email: string; handle: string; variantId?: string }
  | { type: "discount_issued"; email: string; percent: number }
  | { type: "ramadan_interest"; email: string; interests: string[] }
  // Separate pipelines (docs/ROADMAP.md): wholesale/B2B and private creator gifting. None implies marketing consent.
  | { type: "wholesale_enquiry"; email: string; organisation: string; quantity: string }
  | { type: "creator_invited"; inviteId: string }
  | { type: "gift_claimed"; inviteId: string }
  | { type: "gift_dispatched"; inviteId: string }
  | { type: "gift_delivered"; inviteId: string };

export type EventType = CustomerEvent["type"];

export type Consent = { analytics: boolean; marketing: boolean };

/** Behavioural segments derived from events (computed server-side, editable in the dashboard later). */
export const SEGMENTS = [
  { key: "new_subscriber", rule: "newsletter_signup within 14 days AND no purchase", journey: "Welcome sequence (+ first-order offer when enabled)" },
  { key: "checkout_abandoner", rule: "checkout_started with identified email AND no purchase_completed within 1h", journey: "Recovery: reminder at 1h, optional nudge at 24h (max 2 messages)" },
  { key: "first_purchase", rule: "purchase_completed with firstOrder", journey: "Order follow-up + complementary recommendations" },
  { key: "repeat_customer", rule: "orderCount >= 2", journey: "Loyalty / gifting offer" },
  { key: "inactive", rule: "no order in 90 days AND subscribed", journey: "Carefully timed re-engagement (max 1 per 60 days)" },
  { key: "ramadan_interest", rule: "viewed Ramadan/Eid collection OR joined via Ramadan landing", journey: "Ramadan / Eid campaign content" },
] as const;

export interface CrmProvider {
  readonly name: string;
  /** Idempotent: upsert a contact with marketing permission state. */
  upsertContact(c: { email: string; subscribed: boolean; source: string; consentText: string; consentAt: string }): Promise<void>;
  trackEvent(e: CustomerEvent, consent: Consent): Promise<void>;
  unsubscribe(email: string): Promise<void>;
}

/** Default provider: does nothing (events live in Supabase `customer_events`; no third party yet). */
export const noopProvider: CrmProvider = {
  name: "none",
  async upsertContact() {},
  async trackEvent() {},
  async unsubscribe() {},
};

/** True when an event may be stored for this visitor. */
export function mayRecord(e: CustomerEvent, consent: Consent): boolean {
  const anonymousBehaviour = e.type === "first_visit" || ((e.type === "product_viewed" || e.type === "added_to_bag") && !("email" in e && e.email));
  if (anonymousBehaviour) return consent.analytics;
  if (e.type === "newsletter_signup") return true; // the signup itself is the consent act
  return true; // identified transactional events (purchase, checkout) — contract / legitimate interest
}
