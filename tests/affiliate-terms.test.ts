import { describe, expect, it } from "vitest";
import { DEFAULT_TERMS, commissionOn, orderFacts, partnerStatement, type Terms } from "@/lib/affiliate-terms";
import type { CostRow } from "@/lib/finance/costs";
import type { FinOrder } from "@/lib/finance/profit";
const now = new Date("2027-03-01T00:00:00Z");
describe("affiliate terms", () => {
  it("is a share of contribution, capped by revenue share, and leaves Yaqeen a floor", () => {
    const c = commissionOn({ netPence: 5000, contributionPence: 2000, paidAt: "2027-01-01T00:00:00Z" }, DEFAULT_TERMS, now);
    expect(c.duePence).toBe(500); expect(c.payable).toBe(true);                                   // 25% of 2000
    expect(commissionOn({ netPence: 1000, contributionPence: 2000, paidAt: "2027-01-01T00:00:00Z" }, DEFAULT_TERMS, now).duePence).toBe(150); // 15% revenue cap
    expect(commissionOn({ netPence: 5000, contributionPence: 600, paidAt: "2027-01-01T00:00:00Z" }, DEFAULT_TERMS, now).duePence).toBe(100);  // floor keeps 500p
  });
  it("is not payable inside the refund window and never guesses unknown costs", () => {
    expect(commissionOn({ netPence: 5000, contributionPence: 2000, paidAt: "2027-02-25T00:00:00Z" }, DEFAULT_TERMS, now).payable).toBe(false);
    const u = commissionOn({ netPence: 5000, contributionPence: null, paidAt: "2027-01-01T00:00:00Z" }, DEFAULT_TERMS, now);
    expect(u.duePence).toBeNull(); expect(u.payable).toBe(false);
  });
  it("summarises payable, pending and unknown", () => {
    const s = partnerStatement([{ netPence: 5000, contributionPence: 2000, paidAt: "2027-01-01T00:00:00Z" }, { netPence: 5000, contributionPence: 2000, paidAt: "2027-02-27T00:00:00Z" }, { netPence: 5000, contributionPence: null, paidAt: "2027-01-01T00:00:00Z" }], DEFAULT_TERMS, now);
    expect(s).toEqual({ payablePence: 500, pendingPence: 500, ordersWithUnknownCost: 1 });
  });
});

describe("commission models", () => {
  const paid = "2027-01-01T00:00:00Z";
  it("percent of net sales", () => { const t: Terms = { ...DEFAULT_TERMS, model: "percent", percentBps: 1000 }; expect(commissionOn({ netPence: 5000, contributionPence: 2500, paidAt: paid }, t, now).duePence).toBe(500); });
  it("fixed per order, still capped and floor-protected", () => {
    const t: Terms = { ...DEFAULT_TERMS, model: "fixed", fixedPence: 300 };
    expect(commissionOn({ netPence: 5000, contributionPence: 2500, paidAt: paid }, t, now).duePence).toBe(300);
    expect(commissionOn({ netPence: 5000, contributionPence: 600, paidAt: paid }, t, now).duePence).toBe(100);
  });
  it("is zero and not payable for a fully refunded order", () => { expect(commissionOn({ netPence: 0, contributionPence: 100, paidAt: paid }, DEFAULT_TERMS, now)).toMatchObject({ duePence: 0, payable: false }); });
  it("derives order facts from recorded costs and reduces earnings after a partial refund", () => {
    const cost: CostRow = { productHandle: "thobe", effectiveFrom: "2026-01-01", supplierUnitMinor: 1500, purchaseCurrency: "GBP", fxRate: 1, intlShippingPence: 0, dutyPence: 0, irrecoverableTaxPence: 0, customsPence: 0, packagingPence: 0, deliveryPence: 0 };
    const o: FinOrder = { id: "1", day: "2027-01-01", status: "paid", totalPence: 5000, shippingPence: 0, discountPence: 0, refundedPence: 0, lines: [{ handle: "thobe", sku: null, title: "T", quantity: 1, unitPence: 5000 }] };
    const full = orderFacts(o, [cost], { feeBps: 150, feeFixedPence: 20 }); const part = orderFacts({ ...o, refundedPence: 2500 }, [cost], { feeBps: 150, feeFixedPence: 20 });
    expect(full.contributionPence).toBe(5000 - 1500 - 95); expect(part.netPence).toBe(2500);
    expect(commissionOn(part, DEFAULT_TERMS, now).duePence!).toBeLessThan(commissionOn(full, DEFAULT_TERMS, now).duePence!);
    expect(orderFacts(o, [], { feeBps: 150, feeFixedPence: 20 }).contributionPence).toBeNull();
  });
});
