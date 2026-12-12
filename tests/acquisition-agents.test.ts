import { describe, expect, it } from "vitest";
import { cleanMetrics, insights, summarisePerformance, type MetricRow, type PerfItem } from "@/lib/acquisition/performance";
import { marketingProfitability } from "@/lib/acquisition/profitability";
import { monitorPartners, type PartnerInput } from "@/lib/acquisition/monitor";
import { publishingQueue, publishingRoutes, type QueueItem } from "@/lib/acquisition/social";
import { ramadanReadiness } from "@/lib/acquisition/ramadan";
import { contribution } from "@/lib/acquisition/affiliate";

const pi = (id: string): PerfItem => ({ id, title: `Post ${id}`, pillar: "product_education", platform: "instagram", format: "reel", product_handles: ["a"] });
const row = (item_id: string, metrics: MetricRow["metrics"], source: MetricRow["source"] = "platform", on = "2026-12-20"): MetricRow => ({ item_id, platform: "instagram", source, collected_on: on, metrics });

describe("performance intelligence", () => {
  it("accepts only known, non-negative numbers and refuses an empty entry", () => {
    expect(cleanMetrics({ views: "120", saves: 4 })).toEqual({ ok: true, metrics: { views: 120, saves: 4 } });
    expect(cleanMetrics({})).toMatchObject({ ok: false });
    expect(cleanMetrics({ views: -1 })).toMatchObject({ ok: false });
    expect(cleanMetrics({ views: 1.5 })).toMatchObject({ ok: false });
    expect(cleanMetrics({ completion_pct: 101 })).toMatchObject({ ok: false });
    expect(cleanMetrics({ fake_metric: 5 })).toMatchObject({ ok: false });
  });
  it("marks unreported metrics as unavailable, never zero, and keeps estimates out of every total", () => {
    const s = summarisePerformance([row("1", { views: 100, saves: 10, reach: 80 }), row("2", { views: 9999 }, "estimate")], [pi("1"), pi("2")]);
    expect(s.totals.views).toBe(100);
    expect(s.items[0].unavailable).toContain("orders"); expect(s.items[0].values.orders).toBeUndefined();
    expect(s.items[1].estimateOnly).toBe(true); expect(s.reporting).toBe(1);
    expect(s.items[0].rates.saveRate).toBe(12.5);
  });
  it("a later entry replaces an earlier value for the same metric only", () => {
    const s = summarisePerformance([row("1", { views: 10, saves: 1 }, "platform", "2026-12-18"), row("1", { views: 50 }, "platform", "2026-12-25")], [pi("1")]);
    expect(s.items[0].values).toEqual({ views: 50, saves: 1 });
  });
  it("refuses to compare with fewer than three reporting items, then favours orders", () => {
    expect(insights(summarisePerformance([row("1", { views: 5 })], [pi("1")]))[0].text).toMatch(/at least 3/);
    const s = summarisePerformance([row("1", { orders: 4, link_clicks: 50 }), row("2", { orders: 0, link_clicks: 60 }), row("3", { views: 10 })], [pi("1"), pi("2"), pi("3")]);
    const t = insights(s).map((i) => i.text).join("\n");
    expect(t).toMatch(/Post 1.*most orders/); expect(t).toMatch(/Post 2.*60 link clicks and no orders/); expect(t).toMatch(/no order figure/);
  });
});

describe("marketing profitability", () => {
  const costs = { giftProductPence: 2000, giftPackagingPence: 300, giftDeliveryPence: 400, commissionPence: 500, sponsorshipPence: 0, aiSpendPence: 12, otherPence: 0 };
  it("works out contribution and ROMI when every cost is known", () => {
    const r = marketingProfitability(costs, { orders: 3, netGoodsPence: 30000, productCostPence: 9000, deliverySubsidyPence: 600, paymentFeePence: 700 });
    expect(r.spendPence).toBe(3212); expect(r.grossContributionPence).toBe(19700); expect(r.contributionPence).toBe(16488); expect(r.romiPct).toBe(513.3); expect(r.missing).toEqual([]);
  });
  it("never shows a profit when a cost is missing", () => {
    const r = marketingProfitability({ ...costs, giftProductPence: null }, { orders: 1, netGoodsPence: 10000, productCostPence: null, deliverySubsidyPence: 0, paymentFeePence: 0 });
    expect(r.contributionPence).toBeNull(); expect(r.romiPct).toBeNull(); expect(r.spendPence).toBeNull();
    expect(r.missing).toEqual(["gifted product cost", "cost of the products sold"]); expect(r.paybackNote).toMatch(/Incomplete/);
  });
  it("reports a loss when spend exceeds earnings", () => {
    const r = marketingProfitability(costs, { orders: 1, netGoodsPence: 5000, productCostPence: 2500, deliverySubsidyPence: 300, paymentFeePence: 150 });
    expect(r.contributionPence).toBeLessThan(0); expect(r.paybackNote).toMatch(/cost more than it earned/);
  });
  it("with no orders the gross is zero and the spend still counts", () => {
    const r = marketingProfitability(costs, { orders: 0, netGoodsPence: 0, productCostPence: null, deliverySubsidyPence: null, paymentFeePence: null });
    expect(r.grossContributionPence).toBe(0); expect(r.contributionPence).toBe(-3212);
  });
});

describe("affiliate monitor", () => {
  const fee = { bps: 150, fixedPence: 20 };
  const econ = (rev: number, comm: number, cost: number | null = 3000) => contribution({ revenuePence: rev, discountPence: 0, shippingChargedPence: 0, unitCostPence: cost, packagingPence: 100, deliveryCostPence: 300, refundedPence: 0, commissionPence: comm, fee });
  const entry = (o: Partial<PartnerInput["entries"][number]> = {}) => ({ base_pence: 10000, commission_pence: 1000, paid_pence: 0, status: "approved" as const, rate_bps: 1000, economics: econ(10000, 1000), ...o });
  const partner = (o: Partial<PartnerInput> = {}): PartnerInput => ({ creator: { id: "c1", name: "Aisha", code: "AISHA10" }, terms: { commission_bps: 1000, window_days: 30, discount_code: null, status: "approved" }, entries: [entry()], lastOrderOn: "2026-12-10", giftCostPence: 2500, giftCount: 1, ...o });
  it("totals what is owed, and reports contribution profit and net of gifts", () => {
    const m = monitorPartners([partner()], "2026-12-12");
    expect(m.rows[0].owedPence).toBe(1000);
    expect(m.rows[0].contributionPence).not.toBeNull(); expect(m.rows[0].netAfterGiftsPence).toBe((m.rows[0].contributionPence as number) - 2500);
    expect(m.totals.owedPence).toBe(1000);
  });
  it("flags a paid commission on a refunded order as a clawback to act on", () => {
    const m = monitorPartners([partner({ entries: [entry({ status: "paid", paid_pence: 1000, commission_pence: 0, base_pence: 0 })] })], "2026-12-12");
    expect(m.rows[0].clawbackPence).toBe(1000); expect(m.alerts[0].level).toBe("act"); expect(m.alerts[0].text).toMatch(/refunded/);
  });
  it("flags a loss-making arrangement and an unknown profit, never assuming zero cost", () => {
    const loss = monitorPartners([partner({ entries: [entry({ economics: econ(3000, 2500) })] })], "2026-12-12");
    expect(loss.rows[0].contributionPence).toBeLessThan(0); expect(loss.alerts.some((a) => /Losing money/.test(a.text))).toBe(true);
    const unknown = monitorPartners([partner({ entries: [entry({ economics: econ(10000, 1000, null) })] })], "2026-12-12");
    expect(unknown.rows[0].contributionPence).toBeNull(); expect(unknown.rows[0].contributionMissing).toContain("product cost");
  });
  it("flags orders without approved terms and inactive partners, and sorts actions first", () => {
    expect(monitorPartners([partner({ terms: null })], "2026-12-12").alerts[0].text).toMatch(/no approved terms/);
    const idle = monitorPartners([partner({ entries: [], lastOrderOn: "2026-09-01", giftCostPence: 0, giftCount: 0 })], "2026-12-12");
    expect(idle.alerts.map((a) => a.level)).toEqual(["info"]);
  });
  it("a gift with no recorded cost stops the net figure rather than treating it as free", () => {
    const m = monitorPartners([partner({ giftCostPence: null })], "2026-12-12");
    expect(m.rows[0].netAfterGiftsPence).toBeNull(); expect(m.alerts.some((a) => /no cost recorded/.test(a.text))).toBe(true);
  });
});

describe("social media agent", () => {
  const it0 = (o: Partial<QueueItem> = {}): QueueItem => ({ id: "1", title: "t", stage: "approved", platform: "instagram", format: "reel", publish_on: "2026-12-14", approved_at: "2026-12-10T00:00:00Z", publish_state: "none", platform_ref: null, ...o });
  it("only queues approved items and sorts overdue first", () => {
    const q = publishingQueue([it0({ id: "a", publish_on: "2026-12-20" }), it0({ id: "b", publish_on: "2026-12-10" }), it0({ id: "c", approved_at: null, stage: "draft" }), it0({ id: "d", publish_on: "2026-12-12" })], "2026-12-12");
    expect(q.entries.map((e) => e.id)).toEqual(["b", "d", "a"]); expect(q.counts).toMatchObject({ overdue: 1, due_today: 1, later: 1 });
  });
  it("is done only when recorded or platform-confirmed, never because it was exported", () => {
    const q = publishingQueue([it0({ id: "e", publish_state: "exported", publish_on: "2026-12-12" }), it0({ id: "m", publish_state: "manually_posted" }), it0({ id: "p", stage: "scheduled", publish_state: "platform_confirmed", platform_ref: "x" })], "2026-12-12");
    const by = Object.fromEntries(q.entries.map((e) => [e.id, e.lane]));
    expect(by).toEqual({ e: "due_today", m: "done", p: "done" });
  });
  it("without a connection every platform is manual export", () => {
    expect(publishingRoutes([]).every((r) => r.route === "manual_export")).toBe(true);
    expect(publishingRoutes([{ platform: "instagram", status: "connected" }]).find((r) => r.platform === "instagram")!.route).toBe("api_ready");
  });
});

describe("Ramadan readiness", () => {
  const p = (o = {}) => ({ handle: "a", title: "Thobe", status: "purchasable" as const, countedUnits: 20, leadTimeDays: 30, ...o });
  it("a counted purchasable product is ready and may be advertised", () => {
    expect(ramadanReadiness([p()], "2027-02-08", "2026-12-12").products[0]).toMatchObject({ state: "ready", canAdvertiseAsAvailable: true });
  });
  it("low stock with a known lead time shows the order-by date, and flags it once it has passed", () => {
    const a = ramadanReadiness([p({ countedUnits: 2 })], "2027-02-08", "2026-12-12").products[0];
    expect(a.state).toBe("at_risk"); expect(a.orderByDate).toBe("2027-01-02"); expect(a.canAdvertiseAsAvailable).toBe(false);
    expect(ramadanReadiness([p({ countedUnits: 2 })], "2027-02-08", "2027-01-20").products[0].reasons[0]).toMatch(/has passed/);
  });
  it("an unknown lead time is a risk, never a pass; coming-soon products are waitlist only", () => {
    const r = ramadanReadiness([p({ countedUnits: 1, leadTimeDays: null }), p({ handle: "b", title: "Prayer mat", status: "coming_soon", countedUnits: 0 })], "2027-02-08", "2026-12-12");
    expect(r.products[0].state).toBe("unknown"); expect(r.products[1]).toMatchObject({ state: "waitlist_only", canAdvertiseAsAvailable: false });
    expect(r.risks).toHaveLength(1);
  });
});
