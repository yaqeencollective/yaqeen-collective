import { describe, expect, it } from "vitest";
import { aiSpend, lastMonths, marginReadiness, parseInsightOp, summarise } from "../src/lib/insights";
import type { SaleRow } from "../src/lib/vat-monitor";

const s = (date: string, amountPence: number, channel = "website", ref = date + amountPence): SaleRow => ({ channel: channel as never, ref, date, amountPence, treatment: "standard", source: "orders" });

describe("summarise", () => {
  it("reports honest zeros with no sales", () => {
    const r = summarise([], "2026-12-07");
    expect(r.allTimePence).toBe(0); expect(r.avgOrderPence).toBeNull(); expect(r.change30Pct).toBeNull(); expect(r.firstSale).toBeNull(); expect(r.months).toHaveLength(12);
  });
  it("separates the last 30 days from the 30 before and computes the change", () => {
    const r = summarise([s("2026-12-01", 3000), s("2026-11-20", 1000), s("2026-10-20", 2000)], "2026-12-07");
    expect(r.last30Pence).toBe(4000); expect(r.prev30Pence).toBe(2000); expect(r.change30Pct).toBe(100);
    expect(r.orders30).toBe(2); expect(r.avgOrderPence).toBe(2000);
  });
  it("ignores future-dated rows and counts refunds against the month but not as orders", () => {
    const r = summarise([s("2026-12-02", 5000), s("2026-12-03", -1500, "website", "ref"), s("2027-01-01", 9999)], "2026-12-07");
    expect(r.last30Pence).toBe(3500); expect(r.orders30).toBe(1); expect(r.allTimePence).toBe(3500);
  });
  it("splits by channel and keeps the Shopify history as a baseline", () => {
    const r = summarise([s("2026-03-10", 3498, "shopify"), s("2026-05-12", 6746, "shopify"), s("2026-12-02", 2500, "website")], "2026-12-07");
    expect(r.shopifyBaselinePence).toBe(10244); expect(r.shopifyOrders).toBe(2);
    expect(r.channels.find((c) => c.channel === "shopify")?.totalPence).toBe(10244);
    expect(r.channels.reduce((a, c) => a + c.sharePct, 0)).toBeGreaterThan(99.8);
    expect(r.bestMonth?.month).toBe("2026-05");
    expect(r.firstSale).toBe("2026-03-10");
  });
  it("builds twelve calendar months oldest first across a year end", () => {
    const m = lastMonths("2027-02-15", 12);
    expect(m[0]).toBe("2026-03"); expect(m[11]).toBe("2027-02"); expect(lastMonths("2027-01-31", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});

describe("marginReadiness", () => {
  it("counts only products with a supplier cost and lists the rest", () => {
    const r = marginReadiness(["a", "b", "c"], [{ product_handle: "a", unit_cost_pence: 800 }, { product_handle: "b", unit_cost_pence: null }]);
    expect(r).toMatchObject({ products: 3, withCost: 1, pct: 33 }); expect(r.missing).toEqual(["b", "c"]);
  });
  it("is zero, not NaN, for an empty catalogue", () => { expect(marginReadiness([], []).pct).toBe(0); });
});

describe("aiSpend", () => {
  it("counts only this UTC month and flags a zero cap as blocked", () => {
    const a = aiSpend([{ agent_key: "content", cost_pence: 300, occurred_at: "2026-12-02T10:00:00Z" }, { agent_key: "content", cost_pence: 900, occurred_at: "2026-11-30T23:59:59Z" }], "2026-12-07T09:00:00Z", 0);
    expect(a.spentPence).toBe(300); expect(a.byAgent).toEqual({ content: 300 }); expect(a.blocked).toBe(true); expect(a.remainingPence).toBe(0);
  });
});

describe("parseInsightOp", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  it("accepts a decision, an execution mark, a budget and an agent change", () => {
    expect(parseInsightOp({ op: "decide", id, decision: "approved" }).ok).toBe(true);
    expect(parseInsightOp({ op: "executed", id }).ok).toBe(true);
    expect(parseInsightOp({ op: "budget", capPence: 500 }).ok).toBe(true);
    expect(parseInsightOp({ op: "agent", key: "content", status: "active", capPence: 200 }).ok).toBe(true);
  });
  it("refuses unsafe input", () => {
    for (const bad of [null, {}, { op: "decide", id: "x", decision: "approved" }, { op: "decide", id, decision: "executed" }, { op: "budget", capPence: -1 }, { op: "budget", capPence: 100001 }, { op: "budget", capPence: 1.5 }, { op: "agent", key: "Content" }, { op: "agent", key: "content" }, { op: "agent", key: "content", status: "retired" }, { op: "wipe" }])
      expect(parseInsightOp(bad).ok).toBe(false);
  });
});
