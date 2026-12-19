import { describe, expect, it } from "vitest";
import { addMonthsClamped, cashSpent, expensesCsv, monthlyEquivalent, nextRenewal, occurrences, parseExpense, poundsToPence, summarise, type Expense } from "../src/lib/finance/expenses";
import { costOn, landedPence, parseCost, unitEconomics, type CostRow } from "../src/lib/finance/costs";
import { analyse, inventoryAndPricing, isCountable, type FinOrder } from "../src/lib/finance/profit";
import { DEFAULT_PLAN, normalisePlan, project } from "../src/lib/finance/planning";

const ex = (o: Partial<Expense>): Expense => ({ name: "Vercel", category: "hosting", amountPence: 1600, currency: "GBP", frequency: "monthly", paidOn: "2027-01-31", status: "active", ...o });

describe("expense ledger", () => {
  it("converts to a monthly equivalent and never invents a running cost for one-offs", () => {
    expect(monthlyEquivalent(ex({}))).toBe(1600);
    expect(monthlyEquivalent(ex({ frequency: "annual", amountPence: 1200 }))).toBe(100);
    expect(monthlyEquivalent(ex({ frequency: "one_off" }))).toBe(0);
  });
  it("clamps month ends and lists payment dates, stopping at cancellation", () => {
    expect(addMonthsClamped("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonthsClamped("2028-01-31", 1)).toBe("2028-02-29");
    expect(occurrences(ex({}), "2027-01-01", "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(occurrences(ex({ status: "cancelled", cancelledOn: "2027-02-28" }), "2027-01-01", "2027-12-31")).toEqual(["2027-01-31", "2027-02-28"]);
    expect(occurrences(ex({ frequency: "annual", paidOn: "2027-03-01" }), "2027-01-01", "2029-12-31")).toEqual(["2027-03-01", "2028-03-01", "2029-03-01"]);
    expect(cashSpent([ex({}), ex({ frequency: "one_off", paidOn: "2027-02-10", amountPence: 500 })], "2027-02-01", "2027-02-28")).toBe(1600 + 500);
  });
  it("summarises monthly cost, annualised cost and upcoming renewals; ignores cancelled in running cost", () => {
    const list = [ex({}), ex({ name: "Domain", category: "domains", frequency: "annual", amountPence: 1500, paidOn: "2026-02-20" }), ex({ name: "Old tool", category: "software", amountPence: 900, status: "cancelled", cancelledOn: "2027-01-10" })];
    const s = summarise(list, "2027-01-15");
    expect(s.monthlyRecurringPence).toBe(1600 + 125);
    expect(s.annualisedRecurringPence).toBe(1600 * 12 + 1500);
    expect(s.renewals.map((r) => r.name)).toEqual(["Vercel", "Domain"]);
    expect(summarise([list[1]], "2027-01-15", 10).renewals).toEqual([]);   // outside the window
    expect(s.cancelledSavingPence).toBe(900);
    expect(summarise([], "2027-01-15")).toMatchObject({ monthlyRecurringPence: 0, annualisedRecurringPence: 0, renewals: [] });
    expect(nextRenewal(ex({ nextRenewal: "2027-06-01" }), "2027-01-15")).toBe("2027-06-01");
  });
  it("validates input and refuses unsafe receipts", () => {
    expect(poundsToPence("£1,200.99")).toBe(120099);
    expect(poundsToPence("12.345")).toBeNull();
    expect(parseExpense({ name: "Resend", category: "email", amount: "16", frequency: "monthly", paidOn: "2027-01-04" }).ok).toBe(true);
    for (const bad of [{ name: "x", category: "email", amount: "1", frequency: "monthly", paidOn: "2027-01-04" }, { name: "ok name", category: "nope", amount: "1", frequency: "monthly", paidOn: "2027-01-04" }, { name: "ok name", category: "email", amount: "-1", frequency: "monthly", paidOn: "2027-01-04" }, { name: "ok name", category: "email", amount: "1", frequency: "weekly", paidOn: "2027-01-04" }, { name: "ok name", category: "email", amount: "1", frequency: "monthly", paidOn: "2027-02-30" }, { name: "ok name", category: "email", amount: "1", frequency: "monthly", paidOn: "2027-01-04", receiptUrl: "javascript:alert(1)" }, { name: "ok name", category: "email", amount: "1", frequency: "monthly", paidOn: "2027-01-04", status: "cancelled" }])
      expect(parseExpense(bad).ok).toBe(false);
  });
  it("exports CSV that a spreadsheet cannot execute", () => {
    const csv = expensesCsv([ex({ name: '=HYPERLINK("http://x")', notes: 'He said "hi", ok' })]);
    expect(csv).toContain("\"'=HYPERLINK(");
    expect(csv).toContain('"He said ""hi"", ok"');
    expect(csv.split("\n")[0]).toMatch(/^Name,Category,Amount \(GBP\)/);
  });
});

const cost = (o: Partial<CostRow> = {}): CostRow => ({ productHandle: "thobe", effectiveFrom: "2027-01-01", supplierUnitMinor: 1000, purchaseCurrency: "GBP", fxRate: 1, intlShippingPence: 100, dutyPence: 50, irrecoverableTaxPence: 0, customsPence: 0, packagingPence: 30, deliveryPence: 0, ...o });
describe("product cost history", () => {
  it("lands a unit using the recorded exchange rate", () => {
    expect(landedPence(cost({ supplierUnitMinor: 1250, purchaseCurrency: "USD", fxRate: 0.79, intlShippingPence: 100, dutyPence: 50, irrecoverableTaxPence: 20, customsPence: 10 }))).toBe(Math.round(1250 * 0.79) + 180);
  });
  it("uses the cost effective on the order date, not today's cost, and prefers a SKU-specific row", () => {
    const h = [cost({ effectiveFrom: "2027-01-01", supplierUnitMinor: 1000 }), cost({ effectiveFrom: "2027-03-01", supplierUnitMinor: 1400 }), cost({ effectiveFrom: "2027-01-01", variantSku: "TH-58", supplierUnitMinor: 2000 })];
    expect(costOn(h, "thobe", null, "2027-02-15")!.landedPence).toBe(1150);
    expect(costOn(h, "thobe", null, "2027-03-02")!.landedPence).toBe(1550);
    expect(costOn(h, "thobe", "TH-58", "2027-03-02")!.landedPence).toBe(2150);
    expect(costOn(h, "thobe", null, "2026-12-31")).toBeNull();     // before any cost existed: unknown, never zero
    expect(costOn(h, "other", null, "2027-03-02")).toBeNull();
  });
  it("falls back to the launch quote only when there is no history, and labels it", () => {
    const launch = { productHandle: "mat", unitCostPence: 800, shippingPerUnitPence: 100, dutyPerUnitPence: 0, otherPerUnitPence: 0, plannedOrderQty: 0, incomingQty: 0, stage: "quoted" } as never;
    expect(costOn([], "mat", null, "2027-02-01", launch)).toMatchObject({ landedPence: 900, source: "launch_quote" });
  });
  it("computes unit economics and reports an unknown cost as incomplete", () => {
    const e = unitEconomics(2999, { landedPence: 1150, fulfilmentPence: 30, fullPence: 1180, source: "history" }, { bps: 150, fixedPence: 20 });
    expect(e).toMatchObject({ feePence: 65, contributionPence: 2999 - 1180 - 65, complete: true });
    expect(unitEconomics(2999, null, { bps: 150, fixedPence: 20 })).toMatchObject({ complete: false, contributionPence: null, marginPct: null });
  });
  it("validates cost input", () => {
    const ok = parseCost({ productHandle: "thobe", effectiveFrom: "2027-01-01", supplierUnitMinor: 1250, purchaseCurrency: "USD", fxRate: 0.79 });
    expect(ok.ok).toBe(true);
    expect(parseCost({ productHandle: "thobe", effectiveFrom: "2027-01-01", supplierUnitMinor: 1250, purchaseCurrency: "USD" }).ok).toBe(false);      // foreign cost needs its rate
    expect(parseCost({ productHandle: "Bad Handle", effectiveFrom: "2027-01-01", supplierUnitMinor: 1 }).ok).toBe(false);
    expect(parseCost({ productHandle: "thobe", effectiveFrom: "2027-01-01", supplierUnitMinor: -1 }).ok).toBe(false);
    expect(parseCost({ productHandle: "thobe", effectiveFrom: "2027-01-01", supplierUnitMinor: 1, purchaseCurrency: "GBP", fxRate: 2 }).ok).toBe(false);
  });
});

const order = (o: Partial<FinOrder> & { id: string }): FinOrder => ({ day: "2027-02-10", status: "paid", stripeSessionId: "cs_live_1", totalPence: 3495, shippingPence: 395, discountPence: 0, refundedPence: 0, lines: [{ handle: "thobe", sku: null, title: "Thobe", quantity: 1, unitPence: 3100 }], ...o });
const base = { from: "2027-02-01", to: "2027-02-28", launch: {}, expenses: [] as Expense[], commissionsPence: 0 };

describe("revenue, profit and cash flow", () => {
  it("separates revenue, refunds and discounts; never counts test or unpaid orders", () => {
    const r = analyse({ ...base, costs: [cost()], orders: [order({ id: "a" }), order({ id: "b", totalPence: 6290, shippingPence: 0, discountPence: 100, refundedPence: 2000, status: "partially_refunded", lines: [{ handle: "thobe", sku: null, title: "Thobe", quantity: 2, unitPence: 3195 }] }), order({ id: "t", stripeSessionId: "cs_test_x" }), order({ id: "u", status: "pending" })] });
    expect(r.revenue).toMatchObject({ paidOrders: 2, grossProductPence: 3100 + 6390, shippingIncomePence: 395, discountsPence: 100, refundsPence: 2000, testOrdersExcluded: 1 });
    expect(r.revenue.netProductSalesPence).toBe(3100 + 6390 - 100 - 2000);
    expect(isCountable({ status: "paid", stripeSessionId: "cs_test_1" })).toBe(false);
  });
  it("shows profit only when every sold line has a cost, else flags it incomplete", () => {
    const o = [order({ id: "a" }), order({ id: "b", lines: [{ handle: "mystery", sku: null, title: "Mystery", quantity: 1, unitPence: 1000 }] })];
    const r = analyse({ ...base, costs: [cost()], orders: o });
    expect(r.profit.status).toBe("incomplete");
    expect(r.profit.grossProfitPence).toBeNull();
    expect(r.profit.contributionPence).toBeNull();
    expect(r.profit.missingCost).toEqual([{ handle: "mystery", units: 1 }]);
    expect(analyse({ ...base, costs: [], orders: [] }).profit.status).toBe("no_sales");
  });
  it("computes gross profit, contribution and net operating profit from recorded costs", () => {
    const expenses = [ex({ name: "Resend", category: "email", amountPence: 1600, frequency: "monthly", paidOn: "2027-01-15" }), ex({ name: "Reel boost", category: "advertising", frequency: "one_off", paidOn: "2027-02-12", amountPence: 500 }), ex({ name: "Stock", category: "sourcing", frequency: "one_off", paidOn: "2027-02-01", amountPence: 20000 })];
    const r = analyse({ ...base, costs: [cost({ packagingPence: 0 })], orders: [order({ id: "a" })], expenses, commissionsPence: 100, assumptions: { feeBps: 150, feeFixedPence: 20 } });
    const fee = Math.round(3495 * 0.015) + 20;
    expect(r.profit.status).toBe("complete");
    expect(r.profit.grossProfitPence).toBe(3100 - 1150);
    expect(r.profit.contributionPence).toBe(3100 + 395 - 1150 - fee - 100 - 500);   // stock purchases are NOT a profit-and-loss cost until sold
    expect(r.profit.netOperatingPence).toBe(r.profit.contributionPence! - 1600);
    expect(r.cash).toMatchObject({ inPence: 3495, expensesOutPence: 1600 + 500 + 20000, stripePayoutsKnown: false });
    expect(r.cash.netPence).toBe(3495 - 22100);
  });
  it("costs an old order with the cost of its day after a cost change", () => {
    const h = [cost({ effectiveFrom: "2027-01-01", supplierUnitMinor: 1000 }), cost({ effectiveFrom: "2027-02-20", supplierUnitMinor: 2000 })];
    const early = analyse({ ...base, costs: h, orders: [order({ id: "a", day: "2027-02-10" })] });
    const late = analyse({ ...base, costs: h, orders: [order({ id: "b", day: "2027-02-25" })] });
    expect(early.profit.cogsPence).toBe(1150);
    expect(late.profit.cogsPence).toBe(2150);
  });
  it("ranks products and flags low margin against the editable target", () => {
    const o = [order({ id: "a", lines: [{ handle: "thobe", sku: null, title: "Thobe", quantity: 1, unitPence: 3100 }, { handle: "kufi", sku: null, title: "Kufi", quantity: 2, unitPence: 1000 }] })];
    const r = analyse({ ...base, costs: [cost(), cost({ productHandle: "kufi", supplierUnitMinor: 700, intlShippingPence: 0, dutyPence: 0 })], orders: o, assumptions: { targetMarginPct: 40 } });
    expect(r.products.topRevenue[0].handle).toBe("thobe");
    expect(r.products.lowMargin.map((p) => p.handle)).toEqual(["kufi"]);
  });
  it("values stock only for counted variants and lists products missing a cost", () => {
    const v = [{ handle: "thobe", title: "Thobe", sku: null, pricePence: 3100, onHand: 4 }, { handle: "kufi", title: "Kufi", sku: null, pricePence: 1000, onHand: null }, { handle: "mat", title: "Mat", sku: null, pricePence: 2000, onHand: 3 }];
    const r = inventoryAndPricing(v, [cost()], {}, "2027-02-10", { feeBps: 150, feeFixedPence: 20, packagingPerOrderPence: 0, postagePerOrderPence: 0, targetMarginPct: 40 });
    expect(r).toMatchObject({ stockValuePence: 4 * 1150, countedUnits: 7, uncountedVariants: 1, countedVariantsMissingCost: 1 });
    expect(r.missingCost.map((m) => m.handle).sort()).toEqual(["kufi", "mat"]);
  });
});

describe("planning scenarios", () => {
  it("calculates break-even, profit and purchasing need from assumptions", () => {
    const s = { ...DEFAULT_PLAN.scenarios.realistic, visitorsPerMonth: 2000, conversionPct: 2, avgOrderPence: 4000, cogsPct: 40, variableCostPct: 10, fixedCostsPence: 5000, marketingBudgetPence: 10000, creatorGiftingPence: 5000 };
    const p = project(s);
    expect(p).toMatchObject({ marginPct: 50, orders: 40, retailRevenuePence: 160000, retailContributionPence: 80000 });
    expect(p.profitPence).toBe(80000 - 15000 - 5000);
    expect(p.breakEvenRevenuePence).toBe(40000);             // (5000 + 15000) / 50%
    expect(p.breakEvenOrders).toBe(10);
    expect(p.annualisedProfitPence).toBe(60000 * 12);
    expect(p.inventoryPurchasingNeedPence).toBe(64000);
    expect(p.customerAcquisitionCostPence).toBe(Math.round(15000 / 40));
  });
  it("does not divide by a zero margin and treats bad input as the default", () => {
    expect(project({ ...DEFAULT_PLAN.scenarios.realistic, cogsPct: 90, variableCostPct: 10 }).breakEvenRevenuePence).toBeNull();
    const n = normalisePlan({ scenarios: { realistic: { conversionPct: 500, avgOrderPence: "x", visitorsPerMonth: 1234 } } });
    expect(n.scenarios.realistic.conversionPct).toBe(DEFAULT_PLAN.scenarios.realistic.conversionPct);
    expect(n.scenarios.realistic.visitorsPerMonth).toBe(1234);
    expect(DEFAULT_PLAN.updatedOn).toBeNull();
  });
});

import { attributionMetadata, attributionFromMetadata, attributionReport, channelName } from "../src/lib/attribution";
import { attributionFrom, cleanTag, parseEvent } from "../src/lib/analytics";

describe("attribution rules", () => {
  it("captures all five UTM fields and the creator reference, lower-cased", () => {
    expect(attributionFrom("?utm_source=Instagram&utm_medium=Social&utm_campaign=Ramadan_1&utm_content=Reel_A&utm_term=saudi+thobe&ref=amina_k")).toEqual({ source: "instagram", medium: "social", campaign: "ramadan_1", content: "reel_a", term: "saudi thobe", creator: "amina_k" });
  });
  it("drops anything that could carry personal data or markup instead of storing it", () => {
    expect(cleanTag("someone@example.com")).toBeUndefined();
    expect(cleanTag("<script>")).toBeUndefined();
    expect(cleanTag("https://x.test")).toBeUndefined();
    expect(cleanTag("a".repeat(81))).toBeUndefined();
    expect(attributionFrom("?utm_source=a%40b.com&utm_campaign=ok")).toEqual({ campaign: "ok" });
  });
  it("never accepts a purchase from the browser, and re-validates attribution it receives", () => {
    const ok = { id: "abcdefgh12", name: "page_view", anonId: "anon12345", sessionId: "sess12345", path: "/", attribution: { source: "TikTok", medium: "x@y.com", campaign: "eid" }, landing: true, returning: true };
    expect(parseEvent({ ...ok, name: "purchase" })).toBeNull();
    expect(parseEvent({ ...ok, name: "refund" })).toBeNull();
    expect(parseEvent(ok)).toMatchObject({ attribution: { source: "tiktok", campaign: "eid" }, landing: true, returning: true });
    expect(parseEvent(ok)!.attribution).not.toHaveProperty("medium");
  });
  it("carries only validated tags through Stripe metadata and back", () => {
    const m = attributionMetadata({ source: "instagram", campaign: "eid", term: "bad@x.com", medium: "<b>" });
    expect(m).toEqual({ utm_source: "instagram", utm_campaign: "eid" });
    expect(attributionFromMetadata({ ...m, utm_content: "Reel A" })).toEqual({ source: "instagram", campaign: "eid", content: "reel a" });
    expect(attributionMetadata(undefined)).toEqual({});
    expect(attributionFromMetadata({ hold_ref: "x" })).toBeUndefined();
  });
  it("names channels in plain words with creator first", () => {
    expect(channelName({ creator_code: "amina_k", source: "instagram" })).toBe("Creator amina_k");
    expect(channelName({ source: "instagram", medium: "social" })).toBe("instagram / social");
    expect(channelName({ referrer: "google.com" })).toBe("Referral google.com");
    expect(channelName({})).toBe("Direct or unknown");
    expect(channelName(undefined)).toBe("Unattributed");
  });
  const ord = (id: string, total: number, o: object = {}) => ({ id, total_pence: total, refunded_pence: 0, payment_status: "paid", stripe_session_id: `cs_live_${id}`, day: "2027-02-10", ...o });
  const ev = (s: string, name: string, o: object = {}) => ({ session_id: s, name, occurred_at: "2027-02-10T10:00:00Z", ...o });
  it("reports traffic, orders, net revenue and unattributed orders; refunds reduce revenue; test and unpaid orders are excluded", () => {
    const events = [ev("s1", "page_view", { utm_source: "instagram", utm_medium: "social" }), ev("s1", "product_view"), ev("s1", "add_to_bag"), ev("s1", "checkout_start"), ev("s2", "page_view", { utm_source: "instagram", utm_medium: "social" }), ev("s3", "page_view", { referrer: "google.com" })];
    const orders = [ord("a", 5000, { refunded_pence: 1000 }), ord("b", 3000), ord("c", 9999, { stripe_session_id: "cs_test_c" }), ord("d", 7000, { payment_status: "pending" })];
    const touches = [{ order_id: "a", source: "instagram", medium: "social", campaign: "eid", content: "reel_a" }];
    const r = attributionReport(events, orders, touches, { marketingPence: 2000, commissionsPence: 0 });
    const ig = r.channels.find((c) => c.channel === "instagram / social")!;
    expect(ig).toMatchObject({ sessions: 2, productViews: 1, addToBag: 1, checkouts: 1, orders: 1, netPence: 4000, conversionPct: 50 });
    expect(r.channels.find((c) => c.channel === "Referral google.com")).toMatchObject({ sessions: 1, orders: 0 });
    expect(r.unattributed).toEqual({ orders: 1, netPence: 3000, sharePct: 50 });
    expect(r.totals).toMatchObject({ orders: 2, netPence: 7000, attributedOrders: 1 });
    expect(r.campaigns).toEqual([{ campaign: "eid", content: "reel_a", orders: 1, netPence: 4000 }]);
    expect(r.acquisition.costPerOrderPence).toBe(1000);
  });
  it("credits creators and gives no cost-per-order when nothing was spent; empty data does not divide by zero", () => {
    const r = attributionReport([], [ord("a", 4000)], [{ order_id: "a", source: "creator", medium: "referral", creator_code: "amina_k" }], { marketingPence: 0, commissionsPence: 0 });
    expect(r.creators).toEqual([{ code: "amina_k", orders: 1, netPence: 4000 }]);
    expect(r.acquisition.costPerOrderPence).toBeNull();
    expect(attributionReport([], [], [], { marketingPence: 500, commissionsPence: 0 })).toMatchObject({ unattributed: { sharePct: null }, acquisition: { costPerOrderPence: null } });
  });
});
