import { costOn, type CostRow } from "./finance/costs";
import type { Assumptions, FinOrder } from "./finance/profit";

/**
 * Creator and partner commission terms (pure, tested). Three models, all with the same safeguards: paid only on net-of-refund orders after the
 * refund window, never when the order's contribution is unknown (a product cost is not recorded), and always capped so Yaqeen keeps a floor.
 *   percent       a percentage of eligible net sales (goods, after refunds)
 *   contribution  a share of contribution after goods, fulfilment and payment fee
 *   fixed         a fixed amount per eligible order
 * Nothing here pays anyone: payment is a manual, written agreement; payouts are recorded by the founder.
 */
export type Model = "percent" | "contribution" | "fixed";
export type Terms = { model: Model; percentBps: number; shareOfContributionBps: number; fixedPence: number; maxCommissionBps: number; refundWindowDays: number; minContributionKeptPence: number };
export const DEFAULT_TERMS: Terms = { model: "contribution", percentBps: 1000, shareOfContributionBps: 2500, fixedPence: 0, maxCommissionBps: 1500, refundWindowDays: 14, minContributionKeptPence: 500 };

export type OrderFacts = { netPence: number; contributionPence: number | null; paidAt: string };

export function commissionOn(o: OrderFacts, t: Terms, now: Date): { duePence: number | null; payable: boolean; reason?: string } {
  if (o.contributionPence === null) return { duePence: null, payable: false, reason: "Cost not recorded for this order, so contribution is unknown." };
  const cleared = new Date(o.paidAt).getTime() + t.refundWindowDays * 86_400_000;
  const net = Math.max(0, o.netPence), contrib = Math.max(0, o.contributionPence);
  const raw = t.model === "fixed" ? t.fixedPence : t.model === "percent" ? Math.floor((net * t.percentBps) / 10_000) : Math.floor((contrib * t.shareOfContributionBps) / 10_000);
  const cap = Math.floor((net * t.maxCommissionBps) / 10_000);
  const kept = Math.max(0, o.contributionPence - t.minContributionKeptPence);
  const duePence = Math.max(0, Math.min(raw, cap, kept));
  if (net <= 0) return { duePence: 0, payable: false, reason: "Fully refunded." };
  if (now.getTime() < cleared) return { duePence, payable: false, reason: "Inside the refund window." };
  return { duePence, payable: duePence > 0 };
}

export function partnerStatement(orders: OrderFacts[], t: Terms, now: Date) {
  let payable = 0, pending = 0, unknown = 0;
  for (const o of orders) { const c = commissionOn(o, t, now); if (c.duePence === null) unknown++; else if (c.payable) payable += c.duePence; else pending += c.duePence; }
  return { payablePence: payable, pendingPence: pending, ordersWithUnknownCost: unknown };
}

/**
 * Facts for one order from recorded data: net goods revenue after refunds (shipping excluded), and contribution after recorded product cost
 * and the payment fee. Contribution is null when any line's cost is unknown (never treated as zero).
 */
export function orderFacts(o: FinOrder, costs: CostRow[], a: Pick<Assumptions, "feeBps" | "feeFixedPence">): OrderFacts {
  const goods = Math.max(0, o.totalPence - o.shippingPence);
  const net = Math.max(0, goods - Math.max(0, o.refundedPence - 0));
  let cogs = 0, unknown = false;
  for (const l of o.lines) { const c = l.handle ? costOn(costs, l.handle, l.sku, o.day, null) : null; if (!c) { unknown = true; break; } cogs += c.fullPence * l.quantity; }
  const kept = goods > 0 ? net / goods : 0;
  const fee = Math.round((o.totalPence * a.feeBps) / 10_000) + a.feeFixedPence;
  return { netPence: net, contributionPence: unknown || !o.lines.length ? null : Math.round(net - cogs * kept - fee * kept), paidAt: `${o.day}T12:00:00Z` };
}
