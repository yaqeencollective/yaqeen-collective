/**
 * Marketing profitability (pure, tested): what acquisition costs against what it earned, from the same finance numbers as the rest of the
 * dashboard. A cost nobody has entered is `null` and named in `missing`. It is never treated as zero, because that would flatter the result.
 */
export type CostLines = {
  giftProductPence: number | null; giftPackagingPence: number | null; giftDeliveryPence: number | null;
  commissionPence: number | null; sponsorshipPence: number | null; aiSpendPence: number | null; otherPence: number | null;
};
export type Earned = { orders: number; netGoodsPence: number; productCostPence: number | null; deliverySubsidyPence: number | null; paymentFeePence: number | null };
const LABEL: Record<keyof CostLines, string> = { giftProductPence: "gifted product cost", giftPackagingPence: "gift packaging", giftDeliveryPence: "gift delivery", commissionPence: "commission", sponsorshipPence: "sponsorship", aiSpendPence: "AI spend", otherPence: "other marketing spend" };

export type Profitability = {
  spendPence: number | null; knownSpendPence: number; earnedGoodsPence: number; grossContributionPence: number | null; contributionPence: number | null; romiPct: number | null; paybackNote: string; missing: string[];
};

export function marketingProfitability(costs: CostLines, earned: Earned): Profitability {
  const missingSpend: string[] = []; const missingEarned: string[] = [];
  let known = 0;
  for (const k of Object.keys(LABEL) as (keyof CostLines)[]) { const v = costs[k]; if (v == null) missingSpend.push(LABEL[k]); else known += v; }
  if (earned.orders > 0) {
    if (earned.productCostPence == null) missingEarned.push("cost of the products sold");
    if (earned.deliverySubsidyPence == null) missingEarned.push("delivery cost of the orders");
    if (earned.paymentFeePence == null) missingEarned.push("payment fees");
  }
  const missing = [...missingSpend, ...missingEarned];
  const spend = missingSpend.length ? null : known;
  const gross = earned.orders === 0 ? 0 : earned.productCostPence == null || earned.deliverySubsidyPence == null || earned.paymentFeePence == null ? null : earned.netGoodsPence - earned.productCostPence - earned.deliverySubsidyPence - earned.paymentFeePence;
  const contribution = gross == null || spend == null ? null : gross - spend;
  const romi = contribution == null || spend == null || spend === 0 ? null : Math.round((contribution / spend) * 1000) / 10;
  const note = missing.length ? `Incomplete: ${[...new Set(missing)].join(", ")} not entered, so the result is not shown as a profit or loss.`
    : spend === 0 ? "No marketing spend recorded in this period." : contribution! >= 0 ? "Acquisition has covered its cost in this period." : "Acquisition has cost more than it earned in this period.";
  return { spendPence: spend, knownSpendPence: known, earnedGoodsPence: earned.netGoodsPence, grossContributionPence: gross, contributionPence: contribution, romiPct: romi, paybackNote: note, missing: [...new Set(missing)] };
}
