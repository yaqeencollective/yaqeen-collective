import { describe, expect, it } from "vitest";
import { evaluateOffer, maxSafeDiscountPence, discountFor } from "@/lib/promotions";
import type { CostRow } from "@/lib/finance/costs";

const cost = (handle: string, gbpPence: number): CostRow => ({ productHandle: handle, effectiveFrom: "2026-01-01", supplierUnitMinor: gbpPence, purchaseCurrency: "GBP", fxRate: 1, intlShippingPence: 0, dutyPence: 0, irrecoverableTaxPence: 0, customsPence: 0, packagingPence: 0, deliveryPence: 0 });
const day = "2027-01-10";

describe("promotion engine", () => {
  it("never approves when a cost is unknown, and names the product", () => {
    const v = evaluateOffer({ kind: "amount", pence: 500 }, [{ handle: "thobe", retailPence: 5000, quantity: 1 }], [], day);
    expect(v.ok).toBe(false); expect(v.unknownCostFor).toEqual(["thobe"]); expect(v.contributionPence).toBeNull(); expect(v.reasons.join(" ")).toMatch(/Cost not recorded/);
  });
  it("approves a healthy £5 offer over £40 and reports the margin", () => {
    const v = evaluateOffer({ kind: "amount", pence: 500 }, [{ handle: "thobe", retailPence: 5000, quantity: 1 }], [cost("thobe", 1500)], day);
    expect(v.ok).toBe(true); expect(v.paidPence).toBe(4500); expect(v.contributionPence).toBe(4500 - 1500 - Math.round(4500 * 0.015) - 20); expect(v.marginPct!).toBeGreaterThan(25);
  });
  it("blocks when the discount pushes margin under the floor", () => {
    const v = evaluateOffer({ kind: "amount", pence: 1000 }, [{ handle: "thobe", retailPence: 4000, quantity: 1 }], [cost("thobe", 2800)], day);
    expect(v.ok).toBe(false); expect(v.reasons.join(" ")).toMatch(/floor/);
  });
  it("enforces the minimum order and the caps", () => {
    expect(evaluateOffer({ kind: "amount", pence: 500 }, [{ handle: "k", retailPence: 1499, quantity: 1 }], [cost("k", 300)], day).reasons.join(" ")).toMatch(/minimum order/);
    expect(evaluateOffer({ kind: "percent", percent: 50 }, [{ handle: "k", retailPence: 6000, quantity: 1 }], [cost("k", 300)], day).ok).toBe(false);
    expect(discountFor({ kind: "amount", pence: 9999 }, 500)).toBe(500);
  });
  it("finds the largest safe discount, and null when costs are unknown", () => {
    const b = [{ handle: "thobe", retailPence: 5000, quantity: 1 }];
    const m = maxSafeDiscountPence(b, [cost("thobe", 2000)], day)!;
    expect(m).toBeGreaterThan(0); expect(m).toBeLessThanOrEqual(1000);
    expect(evaluateOffer({ kind: "amount", pence: m }, b, [cost("thobe", 2000)], day, { rules: { maxAmountPence: 100000 } }).ok).toBe(true);
    expect(maxSafeDiscountPence(b, [], day)).toBeNull();
  });
});
