import { costOn, unitEconomics, type CostRow, type UnitCost } from "./costs";
import { occurrences, type Expense } from "./expenses";
import type { LaunchItem } from "../launch";

/**
 * Revenue, profit and cash flow, kept apart on purpose (they are different things):
 *  - REVENUE is what customers paid for goods and delivery, net of discounts and refunds.
 *  - PROFIT is revenue less the costs of earning it. It is shown ONLY when every sold line has a known cost; otherwise it is
 *    reported as incomplete with what is missing, and any partial figure is labelled as such, never as profit.
 *  - CASH FLOW is money actually moving: customer payments in, expenses out (including stock purchases, which are not a profit-and-loss
 *    cost until the stock is sold). Stripe payout timing is not available to the app, so cash-in is "paid by customers", not "in the bank".
 * Pure and unit-tested. Integer pence. Test orders (Stripe test mode) and unpaid orders never count.
 */
export type Line = { handle: string | null; sku: string | null; title: string; quantity: number; unitPence: number | null };
export type FinOrder = {
  id: string; number?: number | string | null; day: string; status: string; stripeSessionId?: string | null; source?: string | null;
  totalPence: number; shippingPence: number; discountPence: number; refundedPence: number; lines: Line[]; creatorCode?: string | null; channel?: string | null;
};
export const isCountable = (o: Pick<FinOrder, "status" | "stripeSessionId" | "source">) =>
  ["paid", "partially_refunded", "refunded"].includes(o.status) && !(o.stripeSessionId ?? "").startsWith("cs_test_") && o.source !== "test";

export type Assumptions = { feeBps: number; feeFixedPence: number; packagingPerOrderPence: number; postagePerOrderPence: number; targetMarginPct: number };
export const DEFAULT_ASSUMPTIONS: Assumptions = { feeBps: 150, feeFixedPence: 20, packagingPerOrderPence: 0, postagePerOrderPence: 0, targetMarginPct: 40 };

export type Inputs = {
  from: string; to: string; orders: FinOrder[]; costs: CostRow[]; launch: Record<string, LaunchItem>; expenses: Expense[];
  commissionsPence: number; assumptions?: Partial<Assumptions>; vatRegistered?: boolean;
};

const OPEX = new Set(["hosting", "database", "ai", "video", "email", "domains", "software", "samples", "professional", "other"]);
const MARKETING = new Set(["marketing", "advertising", "gifting"]);
const sumOcc = (es: Expense[], cats: Set<string>, from: string, to: string) => es.filter((e) => cats.has(e.category)).reduce((s, e) => s + occurrences(e, from, to).length * e.amountPence, 0);

export function analyse(i: Inputs) {
  const a = { ...DEFAULT_ASSUMPTIONS, ...(i.assumptions ?? {}) };
  const inPeriod = i.orders.filter((o) => isCountable(o) && o.day >= i.from && o.day <= i.to);
  const excludedTest = i.orders.filter((o) => o.day >= i.from && o.day <= i.to && (o.stripeSessionId ?? "").startsWith("cs_test_")).length;

  let gross = 0, shipping = 0, discounts = 0, refunds = 0, cogs = 0, fees = 0, fulfilEst = 0, orderPackaging = 0, orderPostage = 0;
  let lines = 0, costedLines = 0, estimatedFromQuote = 0;
  const missing = new Map<string, number>();
  const byProduct = new Map<string, { handle: string; title: string; units: number; revenuePence: number; cogsPence: number; costedUnits: number }>();
  const byChannel = new Map<string, { channel: string; orders: number; netPence: number }>();

  for (const o of inPeriod) {
    const productSales = o.totalPence - o.shippingPence + o.discountPence;
    gross += productSales; shipping += o.shippingPence; discounts += o.discountPence; refunds += o.refundedPence;
    fees += Math.round(((o.totalPence) * a.feeBps) / 10_000) + a.feeFixedPence;
    orderPackaging += a.packagingPerOrderPence; orderPostage += a.postagePerOrderPence;
    const ch = byChannel.get(o.channel ?? "Unattributed") ?? { channel: o.channel ?? "Unattributed", orders: 0, netPence: 0 };
    ch.orders += 1; ch.netPence += o.totalPence - o.refundedPence; byChannel.set(ch.channel, ch);
    for (const l of o.lines) {
      lines++;
      const cost: UnitCost | null = l.handle ? costOn(i.costs, l.handle, l.sku, o.day, i.launch[l.handle], i.vatRegistered) : null;
      const key = l.handle ?? l.title;
      const p = byProduct.get(key) ?? { handle: key, title: l.title, units: 0, revenuePence: 0, cogsPence: 0, costedUnits: 0 };
      p.units += l.quantity; p.revenuePence += (l.unitPence ?? 0) * l.quantity;
      if (cost) { costedLines++; cogs += cost.landedPence * l.quantity; fulfilEst += cost.fulfilmentPence * l.quantity; p.cogsPence += cost.landedPence * l.quantity; p.costedUnits += l.quantity; if (cost.source === "launch_quote") estimatedFromQuote++; }
      else missing.set(key, (missing.get(key) ?? 0) + l.quantity);
      byProduct.set(key, p);
    }
  }

  const netProduct = Math.max(0, gross - discounts - refunds);
  const orderCount = inPeriod.length;
  const complete = orderCount > 0 && missing.size === 0;
  const actualPackaging = sumOcc(i.expenses, new Set(["packaging"]), i.from, i.to);
  const actualDelivery = sumOcc(i.expenses, new Set(["shipping"]), i.from, i.to);
  const packagingCost = actualPackaging > 0 ? actualPackaging : orderPackaging;
  const deliveryCost = actualDelivery > 0 ? actualDelivery : orderPostage;
  const marketing = sumOcc(i.expenses, MARKETING, i.from, i.to);
  const operating = sumOcc(i.expenses, OPEX, i.from, i.to);
  const revenueReceived = gross - discounts + shipping - refunds;
  const knownCosts = cogs + fees + packagingCost + deliveryCost + i.commissionsPence + marketing;
  const contribution = netProduct + shipping - knownCosts;

  const status: "no_sales" | "incomplete" | "complete" = orderCount === 0 ? "no_sales" : complete ? "complete" : "incomplete";
  const products = [...byProduct.values()].map((p) => {
    const costComplete = p.costedUnits === p.units;
    const contributionPence = costComplete ? p.revenuePence - p.cogsPence : null;
    return { ...p, costComplete, contributionPence, marginPct: contributionPence !== null && p.revenuePence > 0 ? Math.round((contributionPence / p.revenuePence) * 1000) / 10 : null };
  });
  const rank = (f: (p: (typeof products)[number]) => number | null, dir: 1 | -1, n = 5) => products.filter((p) => f(p) !== null).sort((x, y) => dir * ((f(y) as number) - (f(x) as number))).slice(0, n);

  // Cash movement for the same period (all expenses, including stock purchases; refunds are cash out to customers).
  const cashIn = gross - discounts + shipping;
  const cashOutExpenses = i.expenses.reduce((s, e) => s + occurrences(e, i.from, i.to).length * e.amountPence, 0);

  return {
    period: { from: i.from, to: i.to },
    revenue: { grossProductPence: gross, shippingIncomePence: shipping, discountsPence: discounts, refundsPence: refunds, netProductSalesPence: netProduct, receivedPence: revenueReceived, paidOrders: orderCount, avgOrderPence: orderCount ? Math.round(revenueReceived / orderCount) : null, testOrdersExcluded: excludedTest },
    profit: {
      status,
      cogsPence: cogs, paymentFeesPence: fees, packagingPence: packagingCost, deliveryPence: deliveryCost, commissionsPence: i.commissionsPence, marketingPence: marketing, operatingPence: operating,
      // Only meaningful when status === "complete". When incomplete the UI shows `knownCostsPence` as "costs recorded so far", not profit.
      grossProfitPence: complete ? netProduct - cogs : null,
      contributionPence: complete ? contribution : null,
      netOperatingPence: complete ? contribution - operating : null,
      knownCostsPence: knownCosts,
      paymentFeesAreEstimated: true,
      packagingFromEstimate: actualPackaging === 0, deliveryFromEstimate: actualDelivery === 0,
      coverage: { lines, costedLines, estimatedFromQuote },
      missingCost: [...missing.entries()].map(([handle, units]) => ({ handle, units })),
    },
    products: { topRevenue: rank((p) => p.revenuePence, 1), topContribution: rank((p) => p.contributionPence, 1), topMargin: rank((p) => p.marginPct, 1), lowMargin: products.filter((p) => p.marginPct !== null && p.marginPct < a.targetMarginPct).sort((x, y) => (x.marginPct as number) - (y.marginPct as number)).slice(0, 5), all: products },
    channels: [...byChannel.values()].sort((x, y) => y.netPence - x.netPence),
    cash: {
      inPence: cashIn, refundsOutPence: refunds, expensesOutPence: cashOutExpenses, netPence: cashIn - refunds - cashOutExpenses,
      stripePayoutsKnown: false,
      note: "Customer payments are counted when paid, not when Stripe pays them out. Stock purchases are cash out now but a cost of goods only when sold.",
    },
  };
}

// ─── Stock valuation and pricing review (catalogue level, no sales needed) ───

export type CatalogueVariant = { handle: string; title: string; sku: string | null; pricePence: number; onHand: number | null };
export function inventoryAndPricing(vs: CatalogueVariant[], costs: CostRow[], launch: Record<string, LaunchItem>, today: string, a: Assumptions, vatRegistered = false) {
  let value = 0, countedUnits = 0, uncounted = 0, valuedMissingCost = 0;
  const pricing = vs.map((v) => {
    const cost = costOn(costs, v.handle, v.sku, today, launch[v.handle], vatRegistered);
    const econ = unitEconomics(v.pricePence, cost, { bps: a.feeBps, fixedPence: a.feeFixedPence });
    if (v.onHand === null) uncounted++;
    else { countedUnits += v.onHand; if (cost) value += v.onHand * cost.landedPence; else if (v.onHand > 0) valuedMissingCost++; }
    return { ...v, ...econ, review: econ.marginPct !== null && econ.marginPct < a.targetMarginPct };
  });
  return { stockValuePence: value, countedUnits, uncountedVariants: uncounted, countedVariantsMissingCost: valuedMissingCost, pricing, missingCost: pricing.filter((p) => !p.complete).map((p) => ({ handle: p.handle, title: p.title })), needsPricingReview: pricing.filter((p) => p.review) };
}
