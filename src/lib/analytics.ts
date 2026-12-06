/**
 * Consent-aware measurement (pure helpers, unit-tested). Nothing is recorded unless
 *   1. NEXT_PUBLIC_ANALYTICS === "on" (owner switches it on), AND
 *   2. the visitor accepted analytics (stored locally as "yaqeen-consent").
 * Events carry a random first-party id — no fingerprinting, no third-party scripts, no email.
 * Purchases are recorded server-side from the Stripe webhook (planned), never trusted from the browser.
 */
export const EVENT_NAMES = ["page_view", "product_view", "add_to_bag", "checkout_start", "signup", "enquiry", "gift_claim", "waitlist_join"] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export type Attribution = { source?: string; medium?: string; campaign?: string; creator?: string };
export type AnalyticsEvent = {
  id: string; name: EventName; anonId: string; sessionId: string; path: string; ts: number;
  handle?: string; valuePence?: number; referrer?: string; attribution?: Attribution;
};

const clean = (v: string | null, n = 80) => (v ? v.trim().slice(0, n) || undefined : undefined);

/** utm_* and ?ref=<creator> from a URL's query string. */
export function attributionFrom(search: string): Attribution | undefined {
  const q = new URLSearchParams(search);
  const a: Attribution = { source: clean(q.get("utm_source")), medium: clean(q.get("utm_medium")), campaign: clean(q.get("utm_campaign")), creator: clean(q.get("ref") ?? q.get("creator")) };
  return Object.values(a).some(Boolean) ? a : undefined;
}

export const consentGranted = (raw: string | null): boolean => {
  try { return raw !== null && JSON.parse(raw)?.analytics === true; } catch { return false; }
};

const ID = /^[A-Za-z0-9_-]{8,64}$/;
/** Server-side validation of an incoming event (never trust the client). */
export function parseEvent(raw: unknown): AnalyticsEvent | null {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!EVENT_NAMES.includes(b.name as EventName)) return null;
  if (typeof b.id !== "string" || !ID.test(b.id) || typeof b.anonId !== "string" || !ID.test(b.anonId) || typeof b.sessionId !== "string" || !ID.test(b.sessionId)) return null;
  if (typeof b.path !== "string" || !b.path.startsWith("/") || b.path.length > 300) return null;
  const a = (b.attribution && typeof b.attribution === "object" ? b.attribution : {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : undefined);
  const attribution: Attribution = { source: s(a.source), medium: s(a.medium), campaign: s(a.campaign), creator: s(a.creator) };
  return {
    id: b.id, name: b.name as EventName, anonId: b.anonId, sessionId: b.sessionId, path: b.path, ts: Date.now(),
    handle: typeof b.handle === "string" ? b.handle.slice(0, 120) : undefined,
    valuePence: typeof b.valuePence === "number" && b.valuePence >= 0 && b.valuePence < 10_000_000 ? Math.round(b.valuePence) : undefined,
    referrer: typeof b.referrer === "string" ? b.referrer.slice(0, 200) : undefined,
    attribution: Object.values(attribution).some(Boolean) ? attribution : undefined,
  };
}

/** Conversion funnel from raw counts — shown only when real events exist. */
export function funnel(c: { sessions: number; productViews: number; addToBag: number; checkoutStart: number; purchases: number; revenuePence: number }) {
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
  return {
    viewRate: pct(c.productViews, c.sessions), addRate: pct(c.addToBag, c.productViews), checkoutRate: pct(c.checkoutStart, c.addToBag),
    purchaseRate: pct(c.purchases, c.checkoutStart), conversionRate: pct(c.purchases, c.sessions),
    aovPence: c.purchases > 0 ? Math.round(c.revenuePence / c.purchases) : null,
  };
}
