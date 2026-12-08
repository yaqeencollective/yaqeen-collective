/**
 * Commercial planning: break-even and scenario maths from editable ASSUMPTIONS. Pure and unit-tested.
 * Everything here is a projection from numbers the founder typed; it is never presented as a result or a promise, and the starting
 * values are placeholders to be replaced, labelled as such.
 */
export type Scenario = {
  name: "conservative" | "realistic" | "ambitious";
  visitorsPerMonth: number; conversionPct: number; avgOrderPence: number;
  cogsPct: number;               // product cost as a share of retail revenue
  variableCostPct: number;       // card fees, packaging, delivery as a share of retail revenue
  marketingBudgetPence: number; creatorGiftingPence: number;
  wholesaleRevenuePence: number; wholesaleMarginPct: number;
  fixedCostsPence: number;       // recurring operating costs per month
  purchasingBudgetPence: number;
  targetProfitPence: number; targetRevenuePence: number;
};
export type PlanConfig = { scenarios: Record<Scenario["name"], Scenario>; updatedOn: string | null };

const base = (name: Scenario["name"], v: number, c: number): Scenario => ({
  name, visitorsPerMonth: v, conversionPct: c, avgOrderPence: 3500, cogsPct: 45, variableCostPct: 12, marketingBudgetPence: 0, creatorGiftingPence: 0,
  wholesaleRevenuePence: 0, wholesaleMarginPct: 30, fixedCostsPence: 0, purchasingBudgetPence: 0, targetProfitPence: 0, targetRevenuePence: 0,
});
/** Starting assumptions only. They are not forecasts: replace each with your own number. */
export const DEFAULT_PLAN: PlanConfig = { scenarios: { conservative: base("conservative", 1000, 1), realistic: base("realistic", 3000, 1.5), ambitious: base("ambitious", 8000, 2.2) }, updatedOn: null };

export function project(s: Scenario) {
  const orders = (s.visitorsPerMonth * s.conversionPct) / 100;
  const retailRevenue = orders * s.avgOrderPence;
  const marginPct = Math.max(0, 100 - s.cogsPct - s.variableCostPct);
  const retailContribution = (retailRevenue * marginPct) / 100;
  const wholesaleContribution = (s.wholesaleRevenuePence * s.wholesaleMarginPct) / 100;
  const spend = s.marketingBudgetPence + s.creatorGiftingPence;
  const contributionAfterMarketing = retailContribution + wholesaleContribution - spend;
  const profit = contributionAfterMarketing - s.fixedCostsPence;
  const cogs = (retailRevenue * s.cogsPct) / 100 + (s.wholesaleRevenuePence * (100 - s.wholesaleMarginPct)) / 100;
  // Break-even: retail revenue needed so contribution covers fixed costs and marketing (wholesale held as entered).
  const needed = s.fixedCostsPence + spend - wholesaleContribution;
  const breakEvenRevenue = marginPct > 0 ? Math.max(0, Math.round((needed * 100) / marginPct)) : null;
  const requiredForTarget = marginPct > 0 ? Math.max(0, Math.round(((needed + s.targetProfitPence) * 100) / marginPct)) : null;
  const round = (n: number) => Math.round(n);
  return {
    marginPct, orders: Math.round(orders * 10) / 10, retailRevenuePence: round(retailRevenue), retailContributionPence: round(retailContribution), wholesaleContributionPence: round(wholesaleContribution),
    profitPence: round(profit), annualisedRevenuePence: round((retailRevenue + s.wholesaleRevenuePence) * 12), annualisedProfitPence: round(profit * 12),
    breakEvenRevenuePence: breakEvenRevenue, breakEvenOrders: breakEvenRevenue !== null && s.avgOrderPence > 0 ? Math.ceil(breakEvenRevenue / s.avgOrderPence) : null,
    requiredRevenueForTargetPence: requiredForTarget, requiredOrdersForTarget: requiredForTarget !== null && s.avgOrderPence > 0 ? Math.ceil(requiredForTarget / s.avgOrderPence) : null,
    inventoryPurchasingNeedPence: round(cogs), purchasingWithinBudget: s.purchasingBudgetPence > 0 ? cogs <= s.purchasingBudgetPence : null,
    customerAcquisitionCostPence: orders > 0 && spend > 0 ? round(spend / orders) : null,
    revenueAdequate: s.targetRevenuePence > 0 ? retailRevenue + s.wholesaleRevenuePence >= s.targetRevenuePence : null,
  };
}

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : d);
export function normalisePlan(raw: unknown): PlanConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as { scenarios?: Record<string, Partial<Scenario>>; updatedOn?: unknown };
  const out = { ...DEFAULT_PLAN.scenarios };
  for (const k of ["conservative", "realistic", "ambitious"] as const) {
    const d = DEFAULT_PLAN.scenarios[k]; const x = r.scenarios?.[k] ?? {};
    const money = (key: keyof Scenario) => Math.round(num(x[key], 0, 1_000_000_000, d[key] as number));
    out[k] = { name: k, visitorsPerMonth: Math.round(num(x.visitorsPerMonth, 0, 100_000_000, d.visitorsPerMonth)), conversionPct: num(x.conversionPct, 0, 100, d.conversionPct), avgOrderPence: money("avgOrderPence"),
      cogsPct: num(x.cogsPct, 0, 100, d.cogsPct), variableCostPct: num(x.variableCostPct, 0, 100, d.variableCostPct), marketingBudgetPence: money("marketingBudgetPence"), creatorGiftingPence: money("creatorGiftingPence"),
      wholesaleRevenuePence: money("wholesaleRevenuePence"), wholesaleMarginPct: num(x.wholesaleMarginPct, 0, 100, d.wholesaleMarginPct), fixedCostsPence: money("fixedCostsPence"), purchasingBudgetPence: money("purchasingBudgetPence"), targetProfitPence: money("targetProfitPence"), targetRevenuePence: money("targetRevenuePence") };
  }
  return { scenarios: out, updatedOn: typeof r.updatedOn === "string" ? r.updatedOn.slice(0, 10) : null };
}
