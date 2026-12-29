import { describe, expect, it } from "vitest";
import { DEFAULT_TERMS, commissionOn, partnerStatement } from "@/lib/affiliate-terms";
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
