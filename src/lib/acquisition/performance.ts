/**
 * Marketing performance intelligence (pure, tested). Numbers come only from what the founder enters or an authorised import supplies,
 * each tagged with where it came from. A metric nobody reported is "unavailable", never zero, and an estimate is never added to a total.
 */
export const METRICS = [
  { key: "views", label: "Views", int: true }, { key: "reach", label: "Reach", int: true }, { key: "watch_time_seconds", label: "Watch time (seconds)", int: true },
  { key: "completion_pct", label: "Completion %", int: false, max: 100 }, { key: "saves", label: "Saves", int: true }, { key: "shares", label: "Shares", int: true },
  { key: "likes", label: "Likes", int: true }, { key: "comments", label: "Comments", int: true }, { key: "link_clicks", label: "Link clicks", int: true },
  { key: "site_visits", label: "Site visits", int: true }, { key: "product_views", label: "Product views", int: true }, { key: "add_to_bag", label: "Add to bag", int: true },
  { key: "orders", label: "Orders", int: true }, { key: "attributed_revenue_pence", label: "Attributed revenue (pence)", int: true },
] as const;
export type MetricKey = (typeof METRICS)[number]["key"];
const KEYS = new Set<string>(METRICS.map((m) => m.key));
export const SOURCES = ["platform", "site", "estimate"] as const;
export type Source = (typeof SOURCES)[number];

/** Keep only known metrics as non-negative finite numbers; say what was refused. An empty entry is an error, not a row of zeros. */
export function cleanMetrics(raw: unknown): { ok: true; metrics: Partial<Record<MetricKey, number>> } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Enter at least one number." };
  const metrics: Partial<Record<MetricKey, number>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === "" || v == null) continue;
    if (!KEYS.has(k)) return { ok: false, error: `Unknown metric: ${k}.` };
    const m = METRICS.find((x) => x.key === k)!; const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n) || n < 0) return { ok: false, error: `${m.label} must be a number, zero or more.` };
    if (m.int && !Number.isInteger(n)) return { ok: false, error: `${m.label} must be a whole number.` };
    if ("max" in m && n > m.max) return { ok: false, error: `${m.label} cannot be above ${m.max}.` };
    metrics[k as MetricKey] = n;
  }
  return Object.keys(metrics).length ? { ok: true, metrics } : { ok: false, error: "Enter at least one number." };
}

export type MetricRow = { item_id: string; platform: string; source: Source; collected_on: string; metrics: Partial<Record<MetricKey, number>> };
export type PerfItem = { id: string; title: string; pillar: string; platform: string; format: string; product_handles: string[] };

export type ItemPerf = { item: PerfItem; values: Partial<Record<MetricKey, number>>; unavailable: MetricKey[]; estimateOnly: boolean; collected_on: string | null; rates: { saveRate: number | null; shareRate: number | null; clickRate: number | null; orderRate: number | null } };

/** Latest actual (platform or site) value per metric for each item. Estimates are kept out of the values and flagged. */
export function summarisePerformance(rows: MetricRow[], items: PerfItem[]): { items: ItemPerf[]; totals: Partial<Record<MetricKey, number>>; reporting: number; estimateOnly: number } {
  const byItem = new Map<string, MetricRow[]>();
  for (const r of rows) byItem.set(r.item_id, [...(byItem.get(r.item_id) ?? []), r]);
  const out: ItemPerf[] = items.map((item) => {
    const mine = (byItem.get(item.id) ?? []).sort((a, b) => a.collected_on.localeCompare(b.collected_on));
    const values: Partial<Record<MetricKey, number>> = {}; let last: string | null = null;
    for (const r of mine) if (r.source !== "estimate") { Object.assign(values, r.metrics); last = r.collected_on; }   // later entries overwrite earlier ones, key by key
    const unavailable = METRICS.map((m) => m.key).filter((k) => values[k] === undefined);
    const rate = (n: MetricKey, d: MetricKey) => (values[n] !== undefined && values[d] ? Math.round((values[n]! / values[d]!) * 10_000) / 100 : null);
    return { item, values, unavailable, estimateOnly: mine.length > 0 && last === null, collected_on: last,
      rates: { saveRate: rate("saves", "reach"), shareRate: rate("shares", "reach"), clickRate: rate("link_clicks", "views"), orderRate: rate("orders", "link_clicks") } };
  });
  const totals: Partial<Record<MetricKey, number>> = {};
  for (const p of out) for (const [k, v] of Object.entries(p.values)) totals[k as MetricKey] = (totals[k as MetricKey] ?? 0) + (v as number);
  return { items: out, totals, reporting: out.filter((p) => Object.keys(p.values).length > 0).length, estimateOnly: out.filter((p) => p.estimateOnly).length };
}

export type Insight = { kind: "winner" | "leak" | "gap" | "note"; text: string };
const MIN_ITEMS = 3;

/**
 * Deterministic observations, always attached to the numbers behind them. With fewer than three reporting items there is nothing to compare,
 * and the result says so rather than guessing. Recommendations favour profitable acquisition (orders and revenue) over reach.
 */
export function insights(perf: ReturnType<typeof summarisePerformance>): Insight[] {
  const out: Insight[] = [];
  if (perf.reporting < MIN_ITEMS) return [{ kind: "note", text: `Only ${perf.reporting} item${perf.reporting === 1 ? " has" : "s have"} reported numbers. Enter results for at least ${MIN_ITEMS} posts before comparing.` }];
  const rep = perf.items.filter((p) => Object.keys(p.values).length);
  const ordered = rep.filter((p) => (p.values.orders ?? 0) > 0).sort((a, b) => (b.values.orders ?? 0) - (a.values.orders ?? 0));
  if (ordered[0]) out.push({ kind: "winner", text: `"${ordered[0].item.title}" brought the most orders (${ordered[0].values.orders}). Make more like it before more of anything else.` });
  const clicksNoOrders = rep.filter((p) => (p.values.link_clicks ?? 0) >= 20 && p.values.orders === 0);
  for (const p of clicksNoOrders.slice(0, 2)) out.push({ kind: "leak", text: `"${p.item.title}" had ${p.values.link_clicks} link clicks and no orders. Check the page it sends people to and whether the product is purchasable.` });
  const saved = rep.filter((p) => p.rates.saveRate !== null).sort((a, b) => b.rates.saveRate! - a.rates.saveRate!);
  if (saved[0] && saved[0].item.id !== ordered[0]?.item.id) out.push({ kind: "winner", text: `"${saved[0].item.title}" was saved most (${saved[0].rates.saveRate}% of reach). Saves show intent: consider a follow-up that links to the product.` });
  const noOrderMetric = rep.filter((p) => p.values.orders === undefined).length;
  if (noOrderMetric) out.push({ kind: "gap", text: `${noOrderMetric} item${noOrderMetric === 1 ? "" : "s"} have no order figure, so their sales effect is unknown, not zero.` });
  if (perf.estimateOnly) out.push({ kind: "gap", text: `${perf.estimateOnly} item${perf.estimateOnly === 1 ? " has" : "s have"} only estimates, which are not counted.` });
  return out;
}
