/**
 * Creator and partner commission terms (pure, tested). Commission is a share of CONTRIBUTION after goods, fulfilment and the payment fee
 * (never of revenue), paid only on net-of-refund orders after the refund window, and capped so Yaqeen keeps a floor. Product in kind comes
 * before cash. Nothing here pays anyone: payment is a manual, written agreement approved by the founder.
 */
export type Terms = { shareOfContributionBps: number; maxCommissionBps: number; refundWindowDays: number; minContributionKeptPence: number };
export const DEFAULT_TERMS: Terms = { shareOfContributionBps: 2500, maxCommissionBps: 1500, refundWindowDays: 14, minContributionKeptPence: 500 };

export type OrderFacts = { netPence: number; contributionPence: number | null; paidAt: string };

/** Commission due on one order in pence, or null while it cannot yet be calculated (unknown cost) or is not yet payable. */
export function commissionOn(o: OrderFacts, t: Terms, now: Date): { duePence: number | null; payable: boolean; reason?: string } {
  if (o.contributionPence === null) return { duePence: null, payable: false, reason: "Cost not recorded for this order, so contribution is unknown." };
  const cleared = new Date(o.paidAt).getTime() + t.refundWindowDays * 86_400_000;
  const share = Math.floor((Math.max(0, o.contributionPence) * t.shareOfContributionBps) / 10_000);
  const cap = Math.floor((Math.max(0, o.netPence) * t.maxCommissionBps) / 10_000);
  const kept = Math.max(0, o.contributionPence - t.minContributionKeptPence);
  const duePence = Math.max(0, Math.min(share, cap, kept));
  if (now.getTime() < cleared) return { duePence, payable: false, reason: "Inside the refund window." };
  return { duePence, payable: duePence > 0 };
}

export function partnerStatement(orders: OrderFacts[], t: Terms, now: Date) {
  let payable = 0, pending = 0, unknown = 0;
  for (const o of orders) { const c = commissionOn(o, t, now); if (c.duePence === null) unknown++; else if (c.payable) payable += c.duePence; else pending += c.duePence; }
  return { payablePence: payable, pendingPence: pending, ordersWithUnknownCost: unknown };
}
