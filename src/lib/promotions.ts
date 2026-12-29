import { costOn, unitEconomics, type CostRow } from "./finance/costs";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "./finance/profit";

/**
 * Promotion engine safeguards (pure, tested). An offer is only "ok" when every line in the sample basket has a RECORDED cost
 * (Admin, Finance, Product costs): an unknown cost is never treated as zero and never guessed. Nothing here issues a code,
 * sends an email or changes a price: it answers "is this offer safe to switch on?" and "what is the most we can give?".
 */
export type Offer = { kind: "percent"; percent: number } | { kind: "amount"; pence: number };
export type BasketLine = { handle: string; sku?: string | null; retailPence: number; quantity: number };
export type PromoRules = { minContributionPence: number; minMarginPct: number; minOrderPence: number; maxPercent: number; maxAmountPence: number };
export const DEFAULT_RULES: PromoRules = { minContributionPence: 500, minMarginPct: 25, minOrderPence: 4000, maxPercent: 20, maxAmountPence: 1000 };

export type PromoVerdict = {
  ok: boolean; reasons: string[];
  subtotalPence: number; discountPence: number; paidPence: number;
  /** Contribution after goods, fulfilment, the payment fee and the discount; null when any cost is unknown. */
  contributionPence: number | null; marginPct: number | null;
  unknownCostFor: string[];
};

export function discountFor(offer: Offer, subtotalPence: number): number {
  const d = offer.kind === "percent" ? Math.round((subtotalPence * offer.percent) / 100) : offer.pence;
  return Math.max(0, Math.min(d, subtotalPence));
}

export function evaluateOffer(
  offer: Offer, basket: BasketLine[], history: CostRow[], day: string,
  opts: { rules?: Partial<PromoRules>; assumptions?: Assumptions; shippingCostPence?: number } = {},
): PromoVerdict {
  const rules = { ...DEFAULT_RULES, ...opts.rules }; const a = opts.assumptions ?? DEFAULT_ASSUMPTIONS;
  const reasons: string[] = [];
  const subtotalPence = basket.reduce((s, l) => s + l.retailPence * l.quantity, 0);
  const discountPence = discountFor(offer, subtotalPence); const paidPence = subtotalPence - discountPence;
  if (!basket.length || subtotalPence <= 0) reasons.push("Add at least one priced product to test the offer.");
  if (offer.kind === "percent" && !(offer.percent > 0 && offer.percent <= rules.maxPercent)) reasons.push(`A percentage offer must be between 1% and ${rules.maxPercent}%.`);
  if (offer.kind === "amount" && !(offer.pence > 0 && offer.pence <= rules.maxAmountPence)) reasons.push(`A fixed offer must be between 1p and £${(rules.maxAmountPence / 100).toFixed(2)}.`);
  if (subtotalPence < rules.minOrderPence) reasons.push(`The offer needs a minimum order of £${(rules.minOrderPence / 100).toFixed(2)}; this basket is £${(subtotalPence / 100).toFixed(2)}.`);
  const unknown: string[] = []; let goods = 0;
  for (const l of basket) {
    const c = costOn(history, l.handle, l.sku ?? null, day, null);
    if (!c) { if (!unknown.includes(l.handle)) unknown.push(l.handle); continue; }
    goods += c.fullPence * l.quantity;
  }
  if (unknown.length) reasons.push(`Cost not recorded for ${unknown.join(", ")}. Enter it in Admin, Finance, Product costs first.`);
  let contributionPence: number | null = null; let marginPct: number | null = null;
  if (!unknown.length && basket.length) {
    const fee = Math.round((paidPence * a.feeBps) / 10_000) + a.feeFixedPence;
    contributionPence = paidPence - goods - fee - (opts.shippingCostPence ?? 0);
    marginPct = paidPence > 0 ? Math.round((contributionPence / paidPence) * 1000) / 10 : null;
    if (contributionPence < rules.minContributionPence) reasons.push(`Contribution after the offer is £${(contributionPence / 100).toFixed(2)}, below the £${(rules.minContributionPence / 100).toFixed(2)} floor.`);
    if (marginPct === null || marginPct < rules.minMarginPct) reasons.push(`Margin after the offer is ${marginPct ?? 0}%, below the ${rules.minMarginPct}% floor.`);
  }
  return { ok: reasons.length === 0, reasons, subtotalPence, discountPence, paidPence, contributionPence, marginPct, unknownCostFor: unknown };
}

/** The largest fixed discount (pence) this basket can carry while keeping both floors; 0 when none, null when a cost is unknown. */
export function maxSafeDiscountPence(basket: BasketLine[], history: CostRow[], day: string, opts: Parameters<typeof evaluateOffer>[4] = {}): number | null {
  const probe = evaluateOffer({ kind: "amount", pence: 1 }, basket, history, day, { ...opts, rules: { ...opts.rules, minOrderPence: 0, minContributionPence: -1e9, minMarginPct: -1e9, maxAmountPence: 1e9 } });
  if (probe.unknownCostFor.length || probe.contributionPence === null) return null;
  const rules = { ...DEFAULT_RULES, ...opts.rules }; const a = opts.assumptions ?? DEFAULT_ASSUMPTIONS;
  let best = 0;
  for (let d = 0; d <= Math.min(rules.maxAmountPence, probe.subtotalPence); d += 10) {
    const v = evaluateOffer({ kind: "amount", pence: d }, basket, history, day, { ...opts, rules: { ...opts.rules, maxAmountPence: 1e9, minOrderPence: 0 }, assumptions: a });
    if (v.contributionPence !== null && v.contributionPence >= rules.minContributionPence && (v.marginPct ?? 0) >= rules.minMarginPct) best = d; else break;
  }
  return best;
}
export { unitEconomics };
