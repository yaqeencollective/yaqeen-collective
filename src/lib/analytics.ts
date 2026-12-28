/**
 * Consent-aware measurement (pure helpers, unit-tested). Nothing is recorded unless
 *   1. NEXT_PUBLIC_ANALYTICS === "on" (owner switches it on), AND
 *   2. the visitor accepted analytics (stored locally as "yaqeen-consent").
 * Events carry a random first-party id — no fingerprinting, no third-party scripts, no email.
 * Purchases are recorded server-side from the Stripe webhook (planned), never trusted from the browser.
 */
export const EVENT_NAMES = ["page_view", "product_view", "collection_view", "add_to_bag", "checkout_start", "signup", "enquiry", "gift_claim", "waitlist_join", "winter_colour", "winter_size", "winter_preorder_start"] as const;
/** Deliberately NOT an accepted browser event: purchases and refunds are read from Stripe-written orders only, so a purchase can never be double-counted or forged. */
export type EventName = (typeof EVENT_NAMES)[number];

export type Attribution = { source?: string; medium?: string; campaign?: string; content?: string; term?: string; creator?: string };
export type AnalyticsEvent = {
  id: string; name: EventName; anonId: string; sessionId: string; path: string; ts: number;
  handle?: string; valuePence?: number; referrer?: string; attribution?: Attribution; landing?: boolean; returning?: boolean;
};

/**
 * A campaign tag is a short label such as "instagram", "reel_ramadan_1" or "summer sale". Anything that could carry personal data or markup
 * (an @, a URL, angle brackets, quotes) is dropped rather than stored. Tags are compared case-insensitively, so they are stored lower-case.
 */
export const TAG = /^[a-z0-9][a-z0-9 ._+\-]{0,79}$/;
export function cleanTag(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  return TAG.test(t) && !t.includes("@") ? t : undefined;
}
const only = (a: Attribution): Attribution | undefined => { const o = Object.fromEntries(Object.entries(a).filter(([, v]) => v)) as Attribution; return Object.keys(o).length ? o : undefined; };

/** utm_* and ?ref=<creator> from a URL's query string. Unsafe or oversized values are ignored. */
export function attributionFrom(search: string): Attribution | undefined {
  const q = new URLSearchParams(search);
  return only({ source: cleanTag(q.get("utm_source")), medium: cleanTag(q.get("utm_medium")), campaign: cleanTag(q.get("utm_campaign")), content: cleanTag(q.get("utm_content")), term: cleanTag(q.get("utm_term")), creator: cleanTag(q.get("ref") ?? q.get("creator")) });
}
/** Re-validates attribution that arrived from a browser (events, checkout). Never trust the client's copy. */
export const cleanAttribution = (raw: unknown): Attribution | undefined => {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return only({ source: cleanTag(a.source), medium: cleanTag(a.medium), campaign: cleanTag(a.campaign), content: cleanTag(a.content), term: cleanTag(a.term), creator: cleanTag(a.creator) });
};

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
  return {
    id: b.id, name: b.name as EventName, anonId: b.anonId, sessionId: b.sessionId, path: b.path, ts: Date.now(),
    handle: typeof b.handle === "string" ? b.handle.slice(0, 120) : undefined,
    valuePence: typeof b.valuePence === "number" && b.valuePence >= 0 && b.valuePence < 10_000_000 ? Math.round(b.valuePence) : undefined,
    referrer: typeof b.referrer === "string" ? b.referrer.slice(0, 200) : undefined,
    attribution: cleanAttribution(b.attribution), landing: b.landing === true, returning: b.returning === true,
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
