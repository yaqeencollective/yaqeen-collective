import { cleanAttribution, cleanTag, type Attribution } from "./analytics";

/**
 * Marketing attribution (pure, unit-tested). Rules, also documented in docs/ATTRIBUTION.md:
 *  1. Revenue is ONLY ever read from Stripe-written orders. Browser events are used for traffic and funnel counts, never for revenue, and a
 *     browser can never report a purchase, so a purchase cannot be double-counted or forged.
 *  2. Campaign tags (utm_source, utm_medium, utm_campaign, utm_content, utm_term and ?ref=<creator>) are stored only after the visitor accepted
 *     analytics. Without consent nothing is recorded, so those orders show as Unattributed. They are never guessed.
 *  3. First touch for the visit: the first tagged landing in a browser session is the one kept for that session.
 *  4. A valid creator referral (an agreed or active creator) names the channel for the order and takes priority over UTM tags, which are still kept.
 *  5. One attribution record per order (unique on the order). A repeated webhook or a retried request cannot add a second.
 *  6. Refunds reduce an order's revenue in the same channel. Test orders (Stripe test mode) and unpaid orders are excluded.
 *  7. This is an estimate of where sales came from. It misses visitors who decline analytics, change browser or device, or arrive without tags.
 */

export const META_KEYS = { source: "utm_source", medium: "utm_medium", campaign: "utm_campaign", content: "utm_content", term: "utm_term" } as const;

/** Tags as Stripe Checkout Session metadata (all values pre-validated, so nothing unexpected is stored on the session). */
export function attributionMetadata(raw: unknown): Record<string, string> {
  const a = cleanAttribution(raw);
  const out: Record<string, string> = {};
  if (!a) return out;
  for (const [k, key] of Object.entries(META_KEYS)) { const v = a[k as keyof typeof META_KEYS]; if (v) out[key] = v; }
  return out;
}
export function attributionFromMetadata(m: Record<string, string> | undefined): Attribution | undefined {
  if (!m) return undefined;
  const a: Attribution = { source: cleanTag(m.utm_source), medium: cleanTag(m.utm_medium), campaign: cleanTag(m.utm_campaign), content: cleanTag(m.utm_content), term: cleanTag(m.utm_term) };
  const o = Object.fromEntries(Object.entries(a).filter(([, v]) => v)) as Attribution;
  return Object.keys(o).length ? o : undefined;
}

export type TouchLike = { source?: string | null; medium?: string | null; campaign?: string | null; creator_code?: string | null; referrer?: string | null };
/** The plain-words channel for a visit or an order. Creator first, then campaign source, then referring site, else direct or unknown. */
export function channelName(t: TouchLike | undefined | null): string {
  if (!t) return "Unattributed";
  if (t.creator_code) return `Creator ${t.creator_code}`;
  if (t.source) return t.medium ? `${t.source} / ${t.medium}` : t.source;
  if (t.referrer) return `Referral ${t.referrer}`;
  return "Direct or unknown";
}

export type EventRow = { session_id: string; name: string; utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null; utm_content?: string | null; creator_ref?: string | null; referrer?: string | null; occurred_at?: string };
export type OrderRow = { id: string; total_pence: number; refunded_pence: number; payment_status: string; stripe_session_id?: string | null; source?: string | null; day: string };
export type TouchRow = { order_id: string; source?: string | null; medium?: string | null; campaign?: string | null; content?: string | null; term?: string | null; creator_code?: string | null };

const PAID = new Set(["paid", "partially_refunded", "refunded"]);
const isReal = (o: OrderRow) => PAID.has(o.payment_status) && !(o.stripe_session_id ?? "").startsWith("cs_test_") && o.source !== "test";

export type ChannelRow = { channel: string; sessions: number; productViews: number; addToBag: number; checkouts: number; orders: number; netPence: number; conversionPct: number | null };

export function attributionReport(events: EventRow[], orders: OrderRow[], touches: TouchRow[], spend: { marketingPence: number; commissionsPence: number }) {
  const real = orders.filter(isReal);
  const touchBy = new Map(touches.map((t) => [t.order_id, t]));

  // Visit-level funnel: one channel per session, taken from its first event.
  const sessions = new Map<string, EventRow[]>();
  for (const e of events) { const a = sessions.get(e.session_id) ?? []; a.push(e); sessions.set(e.session_id, a); }
  const ch = new Map<string, ChannelRow>();
  const row = (name: string): ChannelRow => { let r = ch.get(name); if (!r) { r = { channel: name, sessions: 0, productViews: 0, addToBag: 0, checkouts: 0, orders: 0, netPence: 0, conversionPct: null }; ch.set(name, r); } return r; };
  for (const evs of sessions.values()) {
    const first = [...evs].sort((a, b) => (a.occurred_at ?? "").localeCompare(b.occurred_at ?? ""))[0];
    const r = row(channelName({ source: first.utm_source, medium: first.utm_medium, creator_code: first.creator_ref, referrer: first.referrer }));
    r.sessions++;
    if (evs.some((e) => e.name === "product_view")) r.productViews++;
    if (evs.some((e) => e.name === "add_to_bag")) r.addToBag++;
    if (evs.some((e) => e.name === "checkout_start")) r.checkouts++;
  }

  // Revenue: orders only, net of refunds.
  let unattributedOrders = 0, unattributedPence = 0, netTotal = 0;
  const campaigns = new Map<string, { campaign: string; content: string | null; orders: number; netPence: number }>();
  const creators = new Map<string, { code: string; orders: number; netPence: number }>();
  for (const o of real) {
    const net = Math.max(0, o.total_pence - o.refunded_pence); netTotal += net;
    const t = touchBy.get(o.id);
    if (!t) { unattributedOrders++; unattributedPence += net; const r = row("Unattributed"); r.orders++; r.netPence += net; continue; }
    const r = row(channelName({ source: t.source, medium: t.medium, creator_code: t.creator_code }));
    r.orders++; r.netPence += net;
    if (t.creator_code) { const c = creators.get(t.creator_code) ?? { code: t.creator_code, orders: 0, netPence: 0 }; c.orders++; c.netPence += net; creators.set(t.creator_code, c); }
    if (t.campaign) { const k = `${t.campaign}|${t.content ?? ""}`; const c = campaigns.get(k) ?? { campaign: t.campaign, content: t.content ?? null, orders: 0, netPence: 0 }; c.orders++; c.netPence += net; campaigns.set(k, c); }
  }
  for (const r of ch.values()) r.conversionPct = r.sessions > 0 && r.channel !== "Unattributed" ? Math.round((r.orders / r.sessions) * 1000) / 10 : null;

  const totalSpend = spend.marketingPence + spend.commissionsPence;
  return {
    channels: [...ch.values()].sort((a, b) => b.netPence - a.netPence || b.sessions - a.sessions),
    campaigns: [...campaigns.values()].sort((a, b) => b.netPence - a.netPence),
    creators: [...creators.values()].sort((a, b) => b.netPence - a.netPence),
    totals: { sessions: sessions.size, orders: real.length, netPence: netTotal, attributedOrders: real.length - unattributedOrders },
    unattributed: { orders: unattributedOrders, netPence: unattributedPence, sharePct: real.length ? Math.round((unattributedOrders / real.length) * 1000) / 10 : null },
    acquisition: { marketingPence: spend.marketingPence, commissionsPence: spend.commissionsPence, totalPence: totalSpend, costPerOrderPence: real.length > 0 && totalSpend > 0 ? Math.round(totalSpend / real.length) : null, basis: "All marketing, advertising, gifting and creator commission in the period divided by all paid orders (blended, not per channel)." },
    caveats: ["Attribution counts only visitors who accepted analytics, and only tagged or referred visits. Treat it as a guide to where sales come from, not an exact ledger.", "Conversion compares orders to visits that were recorded. Visitors who declined analytics are in neither number."],
  };
}
