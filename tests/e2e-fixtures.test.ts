/* Synthetic fixtures for tests/e2e/acquisition.cjs. Every value is made up for the browser check (label: SYNTHETIC) and is computed with the real libraries,
 * so the screens receive correctly shaped data. Only runs when E2E_FIXTURES_OUT is set:  E2E_FIXTURES_OUT=/path/fixtures.json npx vitest run tests/e2e-fixtures.test.ts */
import { writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { summarisePerformance, insights } from "@/lib/acquisition/performance";
import { marketingProfitability } from "@/lib/acquisition/profitability";
import { monitorPartners } from "@/lib/acquisition/monitor";
import { publishingQueue, publishingRoutes } from "@/lib/acquisition/social";
import { ramadanReadiness } from "@/lib/acquisition/ramadan";
import { contribution } from "@/lib/acquisition/affiliate";
/* eslint-disable @typescript-eslint/no-explicit-any */
describe.skipIf(!process.env.E2E_FIXTURES_OUT)("write synthetic e2e fixtures", () => { it("writes them", () => {

const today = "2026-12-12";
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const item = (n: number, o: any = {}) => ({ id: U(n), stage: "draft", pillar: "product_education", platform: "instagram", format: "reel", title: `SYNTHETIC post ${n}`, hook: `Hook ${n}`, caption: `Caption ${n}`, script: null, cta: "Shop the collection", publish_on: "2026-12-15", religious: false, flags: [], blockers: [], versions: [], publish_state: "none", asset_ids: [], missing_footage: null, source: "agent", version: 1, ...o });
const items = [
  item(1, { format: "carousel", title: "SYNTHETIC carousel: Al Mukallah", stage: "draft" }),
  item(2, { stage: "approved", approved_at: "2026-12-10T10:00:00Z", publish_on: "2026-12-11" }),
  item(3, { stage: "approved", approved_at: "2026-12-10T10:00:00Z", publish_on: "2026-12-12" }),
  item(4, { stage: "approved", approved_at: "2026-12-10T10:00:00Z", publish_on: "2026-12-18", publish_state: "exported" }),
  item(5, { stage: "published", approved_at: "2026-12-01T10:00:00Z", publish_on: "2026-12-05", publish_state: "manually_posted" }),
  item(6, { stage: "idea", title: "SYNTHETIC idea", publish_on: null }),
];
const perfItems = items.map((i) => ({ id: i.id, title: i.title, pillar: i.pillar, platform: i.platform, format: i.format, product_handles: ["al-mukallah-royal-black"] }));
const row = (id: string, metrics: any) => ({ item_id: id, platform: "instagram", source: "platform" as const, collected_on: "2026-12-10", metrics });
const perf = summarisePerformance([row(items[4].id, { views: 1200, saves: 60, shares: 12, reach: 900, orders: 2, link_clicks: 40 })], perfItems);
const costs = { giftProductPence: 2000, giftPackagingPence: null, giftDeliveryPence: 400, commissionPence: 500, sponsorshipPence: 0, aiSpendPence: 0, otherPence: 0 };
const profit = marketingProfitability(costs, { orders: 2, netGoodsPence: 9000, productCostPence: null, deliverySubsidyPence: 600, paymentFeePence: 300 });
const fee = { bps: 150, fixedPence: 20 };
const econ = (rev: number, comm: number, cost: number | null = 3000) => contribution({ revenuePence: rev, discountPence: 0, shippingChargedPence: 0, unitCostPence: cost, packagingPence: 100, deliveryCostPence: 300, refundedPence: 0, commissionPence: comm, fee });
const partners = monitorPartners([{ creator: { id: U(21), name: "SYNTHETIC Partner A", code: "SYNA10" }, terms: { commission_bps: 1000, window_days: 30, discount_code: "SYNA10", status: "approved" }, entries: [{ base_pence: 10000, commission_pence: 1000, paid_pence: 0, status: "approved", rate_bps: 1000, economics: econ(10000, 1000) }, { base_pence: 0, commission_pence: 0, paid_pence: 800, status: "paid", rate_bps: 1000, economics: econ(10000, 1000, null) }], lastOrderOn: "2026-12-10", giftCostPence: 2500, giftCount: 1 }], today);
const ram = ramadanReadiness([{ handle: "al-mukallah-royal-black", title: "Al Mukallah", status: "purchasable", countedUnits: 12, leadTimeDays: 30 }, { handle: "ar-rawdah", title: "Ar Rawdah", status: "purchasable", countedUnits: 1, leadTimeDays: null }, { handle: "x", title: "Coming product", status: "coming_soon", countedUnits: 0, leadTimeDays: null }], "2027-02-08", today);
const q = publishingQueue(items.map((i) => ({ id: i.id, title: i.title, stage: i.stage, platform: i.platform, format: i.format, publish_on: i.publish_on, approved_at: i.approved_at ?? null, publish_state: i.publish_state, platform_ref: null })), today);
const insightsData = {
  ready: true, from: "2026-11-12", to: today,
  performance: { items: perf.items, totals: perf.totals, reporting: perf.reporting, estimateOnly: perf.estimateOnly, insights: insights(perf), eligible: items.length },
  profitability: { result: profit, orders: 2, costs, notes: ["SYNTHETIC figures for a browser check."] },
  partners: { rows: partners.rows, totals: partners.totals, alerts: partners.alerts },
  ramadan: { title: "Ramadan readiness", summary: "SYNTHETIC summary", facts: { products: ram.products.map((p) => ({ handle: p.handle, state: p.state, advertise: p.canAdvertiseAsAvailable })), next: [{ due_on: "2027-01-05", title: "Order by date for Al Mukallah" }] }, actions: ram.risks },
  queue: q, routes: publishingRoutes([]), reports: { social: { title: "Publishing queue", at: "2026-12-12T08:00:00Z", summary: "SYNTHETIC" } },
};
const deck = { size: "instagram_portrait", showBrand: true, showCounter: true, slides: [
  { template: "cover", kicker: "Al Mukallah", headline: "Black on black, made to be worn daily", image: "photo:al-mukallah-royal-black:1" },
  { template: "statement", headline: "A cap that sits quietly", body: "Soft cotton, clean lines." },
  { template: "closing", headline: "Shop the collection", body: "yaqeencollective.com" } ] };
const acquisition = {
  ready: true, migration: "022", items,
  settings: { pillar_weights: { product_education: 3, brand_story: 2, community: 2, ramadan: 2, offer: 1, behind_scenes: 1, gifting: 1 }, weekly_target: 5, ramadan_start: "2027-02-08", eid_al_fitr: "2027-03-10", dates_confirmed: false, dates_note: "Estimate" },
  creators: [], contacts: [], terms: [], connections: [], products: [{ handle: "al-mukallah-royal-black", title: "Al Mukallah", status: "purchasable" }],
};
const aff = { ready: true, entries: [], terms: [{ id: U(31), creator_id: U(21), commission_bps: 1000, window_days: 30, discount_code: "SYNA10", status: "approved" }], gifts: [], creators: [{ id: U(21), name: "SYNTHETIC Partner A", code: "SYNA10" }], budget: null, summary: {} };
writeFileSync(process.env.E2E_FIXTURES_OUT!, JSON.stringify({ acquisition, insightsData, aff, deck, today }));
})});
