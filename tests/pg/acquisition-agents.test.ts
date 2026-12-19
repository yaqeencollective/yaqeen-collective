import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { composePartners, composeRamadan, composeSocial, runRulesReport } from "../../src/lib/agents/acquisition-agents";
import { loadMarketingProfit } from "../../src/lib/acquisition/loaders";

/** The three model-free Part 2A agents and the marketing profit read, on real PostgreSQL with synthetic rows (throwaway database, dropped afterwards). */
describe.skipIf(!hasPg)("acquisition rules agents and marketing profit (PostgreSQL)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>; let creatorId: string; let orderId: string;
  const NOW = new Date("2026-12-12T09:00:00Z");
  beforeAll(async () => {
    db = await createTestDb(8); adb = pgAdapter(db);
    const p = await db.one<{ id: string }>("insert into products (handle, title, available, purchasable) values ('white-thobe','White thobe', true, true) returning id");
    await db.q("insert into products (handle, title, available, purchasable, lifecycle) values ('prayer-mat','Prayer mat', true, false, 'coming_soon')");
    const v = await db.one<{ id: string }>("insert into product_variants (product_id, title, sku, price_amount, inventory_quantity) values ($1,'M','WT-M', 60, 2) returning id", [p.id]);
    creatorId = (await db.one<{ id: string }>("insert into creators (name, platform, handle, code, status) values ('Synthetic Creator','instagram','@syn','ysyn','agreed') returning id")).id;
    const t = await db.one<{ id: string }>("insert into affiliate_terms (creator_id, commission_bps, window_days, status, approved_by, approved_at) values ($1, 1000, 30, 'approved', 'founder', now()) returning id", [creatorId]);
    orderId = (await db.one<{ id: string }>("insert into orders (email, total_pence, shipping_pence, payment_status, paid_at, created_at, creator_ref, stripe_session_id) values ('buyer@example.invalid', 6000, 0, 'paid', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00Z', 'ysyn', 'cs_live_syn') returning id")).id;
    await db.q("insert into order_items (order_id, variant_id, sku, title, quantity, unit_pence, created_at) values ($1,$2,'WT-M','White thobe',1,6000,'2026-12-05T10:00:00Z')", [orderId, v.id]);
    await db.q("insert into commission_entries (creator_id, terms_id, order_id, rate_bps, base_pence, commission_pence, status, approved_by, approved_at) values ($1,$2,$3,1000,6000,600,'approved','founder', now())", [creatorId, t.id, orderId]);
    await db.q("update ai_agents set status='active' where key in ('social','affiliate','ramadan')");
  }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("Social: lists approved items by lane, never counts an export as posted, and posts nothing", async () => {
    await db.q(`insert into content_items (pillar, title, stage, publish_on, approved_at, approved_by, publish_state) values
      ('product_education','Overdue reel','approved','2026-12-10', now(),'f','none'), ('product_education','Exported today','approved','2026-12-12', now(),'f','exported'),
      ('product_education','Draft only','draft','2026-12-11', null, null,'none')`);
    const r = await composeSocial(adb, NOW);
    expect(r.facts.counts).toMatchObject({ overdue: 1, due_today: 1, done: 0 });
    expect(r.title).toMatch(/1 overdue, 1 due today/); expect(r.actions.join()).toMatch(/Overdue reel/);
    expect((r.facts.routes as { route: string }[]).every((x) => x.route === "manual_export")).toBe(true);
  });

  it("Affiliates: owed commission, and profit left unknown because no product cost is recorded", async () => {
    const r = await composePartners(adb, NOW);
    expect(r.title).toMatch(/1 partner, £6\.00 owed/);
    const partner = (r.facts.partners as { contributionPence: number | null }[])[0];
    expect(partner.contributionPence).toBeNull();                       // no product_costs row: unknown, never zero
    expect(r.actions.join()).toMatch(/Profit unknown: .*product cost/);
    await db.q("insert into product_costs (product_handle, variant_sku, effective_from, supplier_unit_minor, packaging_pence, delivery_pence) values ('white-thobe', null, '2026-01-01', 2000, 150, 350)");
    const r2 = await composePartners(adb, NOW);
    const known = (r2.facts.partners as { contributionPence: number | null }[])[0].contributionPence;
    expect(known).toBe(6000 - 2000 - 500 - Math.round(6000 * 150 / 10000) - 20 - 600);   // revenue - landed - packaging/delivery - fee - commission
  });

  it("Ramadan: only counted purchasable stock may be advertised; unlaunched products are waiting-list only", async () => {
    const r = await composeRamadan(adb, NOW);
    const by = Object.fromEntries((r.facts.products as { handle: string; state: string; advertise: boolean }[]).map((p) => [p.handle, p]));
    expect(by["white-thobe"]).toMatchObject({ state: "unknown", advertise: false });      // 2 counted, no lead time recorded: a risk, not a pass
    expect(by["prayer-mat"]).toMatchObject({ state: "waitlist_only", advertise: false });
    expect(r.facts.confirmed).toBe(false); expect(r.summary).toMatch(/not confirmed/);
  });

  it("marketing profit: spend and earnings from the same finance data, with unknown costs named", async () => {
    await db.q("insert into expenses (name, category, amount_pence, paid_on) values ('Paid placement','advertising', 1500, '2026-12-03')");
    const r = await loadMarketingProfit(adb, "2026-12-01", "2026-12-31");
    expect(r.orders).toBe(1); expect(r.costs.sponsorshipPence).toBe(1500); expect(r.costs.commissionPence).toBe(600);
    expect(r.costs.giftProductPence).toBe(0);                                              // no gifts at all is zero, not unknown
    expect(r.result.earnedGoodsPence).toBe(6000);
    expect(r.result.missing).toEqual([]);
    expect(r.result.contributionPence).not.toBeNull();
  });

  it("each run is recorded with a report for the founder, and an agent that is switched off refuses to run", async () => {
    const ok = await runRulesReport(adb, "social", "manual", composeSocial, NOW);
    expect(ok.ok).toBe(true);
    expect((await db.q("select 1 from ai_approvals where agent_key='social' and kind='report'")).length).toBe(1);
    await db.q("update ai_agents set status='paused' where key='affiliate'");
    expect(await runRulesReport(adb, "affiliate", "manual", composePartners, NOW)).toMatchObject({ ok: false, status: 409 });
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(0);   // no model call, no spend
  });
});
