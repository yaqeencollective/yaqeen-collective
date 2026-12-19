import { parseSchedule } from "./agents/schedule";
import { addDays, addMonths, firstOfMonth, isDay, type SaleRow } from "./vat-monitor";

/**
 * Business intelligence for the founder: revenue by month and channel, order value, a Shopify baseline, margin readiness and AI spend.
 * Pure (no I/O) so it is unit-tested. It reads the same one-source-per-channel sales as the VAT monitor, so the two can never disagree.
 * Nothing here invents a figure: with no sales it reports zeros and says what is missing.
 */
export type MonthRow = { month: string; totalPence: number; orders: number; byChannel: Record<string, number> };
export type ChannelRow = { channel: string; totalPence: number; orders: number; sharePct: number };
export type Summary = {
  asOf: string;
  last30Pence: number; prev30Pence: number; change30Pct: number | null;
  last90Pence: number; trailing12Pence: number; allTimePence: number;
  orders30: number; avgOrderPence: number | null;
  firstSale: string | null;
  months: MonthRow[]; channels: ChannelRow[];
  /** The Shopify history is the baseline the new store is judged against. */
  shopifyBaselinePence: number; shopifyOrders: number;
  bestMonth: MonthRow | null;
};

const monthOf = (day: string) => day.slice(0, 7);

/** The last `n` calendar months ending in the month of `asOf`, oldest first. */
export function lastMonths(asOf: string, n: number): string[] {
  const out: string[] = [];
  let d = firstOfMonth(asOf);
  for (let i = 0; i < n; i++) { out.unshift(d.slice(0, 7)); d = addMonths(d, -1); }
  return out;
}

const sum = (rows: SaleRow[]) => rows.reduce((a, r) => a + r.amountPence, 0);
const between = (rows: SaleRow[], from: string, to: string) => rows.filter((r) => r.date >= from && r.date <= to);

export function summarise(sales: SaleRow[], asOf: string, monthCount = 12): Summary {
  if (!isDay(asOf)) throw new Error("asOf must be a day");
  const valid = sales.filter((s) => isDay(s.date) && s.date <= asOf);
  const l30 = between(valid, addDays(asOf, -29), asOf);
  const p30 = between(valid, addDays(asOf, -59), addDays(asOf, -30));
  const l90 = between(valid, addDays(asOf, -89), asOf);
  const t12 = between(valid, addDays(addMonths(asOf, -12), 1), asOf);
  const positive = (rs: SaleRow[]) => rs.filter((r) => r.amountPence > 0);
  const orders30 = positive(l30).length;

  const months: MonthRow[] = lastMonths(asOf, monthCount).map((m) => {
    const rows = valid.filter((s) => monthOf(s.date) === m);
    const byChannel: Record<string, number> = {};
    for (const r of rows) byChannel[r.channel] = (byChannel[r.channel] ?? 0) + r.amountPence;
    return { month: m, totalPence: sum(rows), orders: positive(rows).length, byChannel };
  });

  const total12 = sum(t12);
  const chan = new Map<string, { t: number; n: number }>();
  for (const r of t12) { const c = chan.get(r.channel) ?? { t: 0, n: 0 }; c.t += r.amountPence; if (r.amountPence > 0) c.n++; chan.set(r.channel, c); }
  const channels: ChannelRow[] = [...chan.entries()].map(([channel, c]) => ({ channel, totalPence: c.t, orders: c.n, sharePct: total12 > 0 ? Math.round((c.t / total12) * 1000) / 10 : 0 })).sort((a, b) => b.totalPence - a.totalPence);

  const shopify = valid.filter((s) => s.channel === "shopify");
  const dates = valid.map((s) => s.date).sort();
  const best = months.reduce<MonthRow | null>((b, m) => (m.totalPence > (b?.totalPence ?? 0) ? m : b), null);
  return {
    asOf,
    last30Pence: sum(l30), prev30Pence: sum(p30),
    change30Pct: sum(p30) > 0 ? Math.round(((sum(l30) - sum(p30)) / sum(p30)) * 1000) / 10 : null,
    last90Pence: sum(l90), trailing12Pence: total12, allTimePence: sum(valid),
    orders30, avgOrderPence: orders30 > 0 ? Math.round(sum(positive(l30)) / orders30) : null,
    firstSale: dates[0] ?? null,
    months, channels,
    shopifyBaselinePence: sum(shopify), shopifyOrders: positive(shopify).length,
    bestMonth: best,
  };
}

// ───────────────────────────────────────────────────────────────────────── margin readiness

export type CostRow = { product_handle: string; unit_cost_pence: number | null };
/** How many catalogue products have a supplier cost entered, i.e. how far margin reporting can be trusted. */
export function marginReadiness(handles: string[], costs: CostRow[]) {
  const have = new Set(costs.filter((c) => c.unit_cost_pence != null).map((c) => c.product_handle));
  const covered = handles.filter((h) => have.has(h)).length;
  return { products: handles.length, withCost: covered, missing: handles.filter((h) => !have.has(h)), pct: handles.length ? Math.round((covered / handles.length) * 100) : 0 };
}

// ───────────────────────────────────────────────────────────────────────── AI operations

export type UsageRow = { agent_key: string; cost_pence: number; occurred_at: string };
export function monthStartUtc(now: string): string { return `${now.slice(0, 7)}-01T00:00:00.000Z`; }
export function aiSpend(usage: UsageRow[], now: string, capPence: number) {
  const start = monthStartUtc(now);
  const thisMonth = usage.filter((u) => u.occurred_at >= start);
  const total = thisMonth.reduce((a, u) => a + u.cost_pence, 0);
  const byAgent: Record<string, number> = {};
  for (const u of thisMonth) byAgent[u.agent_key] = (byAgent[u.agent_key] ?? 0) + u.cost_pence;
  return { spentPence: total, capPence, remainingPence: Math.max(0, capPence - total), byAgent, blocked: capPence <= 0 };
}

// ───────────────────────────────────────────────────────────────────────── admin operations (validated)

export type InsightOp =
  | { op: "decide"; id: string; decision: "approved" | "rejected" }
  | { op: "executed"; id: string }
  | { op: "budget"; capPence: number }
  | { op: "agent"; key: string; status?: "paused" | "active"; capPence?: number }
  | { op: "run"; key: string }
  | { op: "schedule"; key: string; enabled: boolean; when?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CAP = 100_000; // £1,000 a month, a deliberate ceiling for the dashboard; raise it in code, not by accident
const intIn = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

export function parseInsightOp(raw: unknown): { ok: true; value: InsightOp } | { ok: false; error: string } {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid request." };
  if (b.op === "decide") {
    if (typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Unknown item." };
    if (b.decision !== "approved" && b.decision !== "rejected") return { ok: false, error: "Choose approve or reject." };
    return { ok: true, value: { op: "decide", id: b.id, decision: b.decision } };
  }
  if (b.op === "executed") {
    if (typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Unknown item." };
    return { ok: true, value: { op: "executed", id: b.id } };
  }
  if (b.op === "budget") {
    if (!intIn(b.capPence, 0, MAX_CAP)) return { ok: false, error: "The monthly limit must be between £0 and £1,000." };
    return { ok: true, value: { op: "budget", capPence: b.capPence } };
  }
  if (b.op === "agent") {
    if (typeof b.key !== "string" || !/^[a-z][a-z0-9_]{2,39}$/.test(b.key)) return { ok: false, error: "Unknown agent." };
    const v: InsightOp = { op: "agent", key: b.key };
    if (b.status !== undefined) { if (b.status !== "paused" && b.status !== "active") return { ok: false, error: "Status must be paused or active." }; v.status = b.status; }
    if (b.capPence !== undefined) { if (!intIn(b.capPence, 0, MAX_CAP)) return { ok: false, error: "The agent limit must be between £0 and £1,000." }; v.capPence = b.capPence; }
    if (v.status === undefined && v.capPence === undefined) return { ok: false, error: "Nothing to change." };
    return { ok: true, value: v };
  }
  if (b.op === "run") {
    if (typeof b.key !== "string" || !/^[a-z][a-z0-9_]{2,39}$/.test(b.key)) return { ok: false, error: "Unknown agent." };
    return { ok: true, value: { op: "run", key: b.key } };
  }
  if (b.op === "schedule") {
    if (typeof b.key !== "string" || !/^[a-z][a-z0-9_]{2,39}$/.test(b.key)) return { ok: false, error: "Unknown agent." };
    if (typeof b.enabled !== "boolean") return { ok: false, error: "Choose on or off." };
    if (b.when !== undefined && (typeof b.when !== "string" || !parseSchedule(b.when))) return { ok: false, error: "That schedule is not valid." };
    return { ok: true, value: { op: "schedule", key: b.key, enabled: b.enabled, ...(b.when !== undefined && { when: b.when as string }) } };
  }
  return { ok: false, error: "Unknown action." };
}
