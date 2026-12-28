import { describe, expect, it, vi } from "vitest";
import { composeFollowups, composeSupplierWatch, composeWaitlistDemand, composeProfitSnapshot, composePurchasingPlan, composeSiteHealth, composeFounderBriefing, composeQuoteComparison, RULES_WORKFLOWS } from "../src/lib/agents/rules-workflows";
import { agentDef } from "../src/lib/agents/registry";

/** A chainable stand-in for the database: every filter returns itself and awaiting it yields the table's rows. */
const fake = (tables: Record<string, unknown[]>) => ({ from: (t: string) => { const q: Record<string, unknown> = {}; const chain = new Proxy(q, { get: (_o, k) => (k === "then" ? (res: (v: unknown) => void) => res({ data: tables[t] ?? [], error: null }) : () => chain) }); return chain; } }) as never;
const now = new Date("2026-12-26T09:00:00Z");

describe("rules workflows (no model, nothing sent)", () => {
  it("every workflow is registered on its agent and has a composer", () => {
    for (const k of Object.keys(RULES_WORKFLOWS)) { const [a, w] = k.split(":"); expect(agentDef(a)?.workflows, k).toContain(w); }
  });
  it("CRM follow-ups: a reply and an overdue next action are surfaced, a fresh contact is not", async () => {
    const r = await composeFollowups(fake({ crm_organisations: [
      { id: "1", name: "Masjid A", segment: "masjid", status: "replied", next_action: null, next_action_on: null, updated_at: "2026-12-25T00:00:00Z" },
      { id: "2", name: "School B", segment: "academy", status: "contacted", next_action: "Call", next_action_on: "2026-12-20", updated_at: "2026-12-25T00:00:00Z" },
      { id: "3", name: "Shop C", segment: "retailer", status: "contacted", next_action: null, next_action_on: null, updated_at: "2026-12-25T00:00:00Z" }] }), now);
    expect(r.title).toContain("2 need attention"); expect(r.actions.join(" ")).toContain("Masjid A"); expect(r.actions.join(" ")).not.toContain("Shop C");
  });
  it("supplier watch never treats a supplier as comparable without a recorded quote", async () => {
    const r = await composeSupplierWatch(fake({ suppliers: [{ id: "s1", name: "A", status: "identified", country: "TR" }, { id: "s2", name: "B", status: "quoted", country: "PK" }], supplier_quotes: [{ supplier_id: "s2" }], ai_approvals: [{ title: "Draft to A" }] }), now);
    expect(r.actions).toContain("Request a written quote from A"); expect(r.actions).not.toContain("Request a written quote from B"); expect(r.summary).toContain("1 supplier draft");
  });
  it("waiting-list demand reports honestly when the list is empty, and plans units when it is not", async () => {
    expect((await composeWaitlistDemand(fake({ waitlist_entries: [] }), now)).title).toContain("no registrations");
    const rows = Array.from({ length: 10 }, (_, i) => ({ colour: "Black", size: "M", height_cm: 180, source: i < 6 ? "whatsapp" : "instagram", utm: null, ref_code: null, consent: i % 2 === 0, status: "active", email: `p${i}@customers.co.uk` }));
    const r = await composeWaitlistDemand(fake({ waitlist_entries: rows }), now);
    expect(r.facts).toMatchObject({ unique: 10, plan: { units: 4 } }); expect(r.summary).toContain("not a forecast"); expect(r.summary).toContain("whatsapp (6)");
  });
  it("profit snapshot states no profit without costs, and says plainly when there are no orders", async () => {
    expect((await composeProfitSnapshot(fake({ orders: [] }), now)).summary).toContain("Nothing to analyse");
    const r = await composeProfitSnapshot(fake({ orders: [{ total_pence: 5000, shipping_pence: 0, discount_pence: 500, refunded_pence: 1000, payment_status: "paid", paid_at: null }] }), now);
    expect(r.summary).toContain("£50.00 taken"); expect(r.summary).toContain("no profit figure is stated without them");
  });
  it("purchasing plan recommends and never orders; the budget is a ceiling", async () => {
    const r = await composePurchasingPlan(fake({ product_variants: [{ title: "Black / M", inventory_quantity: 1, product_id: "p" }, { title: "Black / L", inventory_quantity: 9, product_id: "p" }], waitlist_entries: [] }), now);
    expect(r.title).toContain("1 variants"); expect(r.summary).toContain("ceiling, not an approval");
  });
  it("quote comparison states there is nothing to compare without recorded quotes, and ranks real quotes by landed cost", async () => {
    expect((await composeQuoteComparison(fake({ suppliers: [{ id: "s1", name: "A" }] }), now)).summary).toContain("estimate, not a quote");
    const q = (id: string, unit: number, ship: number) => ({ supplier_id: id, product_handle: "kufi", currency: "GBP", unit_price_minor: unit, moq: 10, shipping_minor: ship, duty_bps: 0, other_minor: 0, fx_to_gbp: 1, lead_time_days: 14, sample_status: "approved", quote_source: "email 20 Dec" });
    const r = await composeQuoteComparison(fake({ suppliers: [{ id: "s1", name: "A" }, { id: "s2", name: "B" }], supplier_quotes: [q("s1", 500, 2000), q("s2", 450, 3000)] }), now);
    expect(r.actions[0]).toContain("A is cheapest landed at £7.00");
  });
  it("founder briefing ranks shipping and replies above reports, and says plainly when nothing is needed", async () => {
    const busy = await composeFounderBriefing(fake({ orders: [{ order_number: 1, total_pence: 4000, refunded_pence: 0 }], crm_drafts: [{ id: "d" }], ai_approvals: [{ agent_key: "content" }], crm_organisations: [{ id: "1", name: "Masjid A", segment: "masjid", status: "replied", next_action: null, next_action_on: null, updated_at: "2026-12-25T00:00:00Z" }] }), now);
    expect(busy.actions[0]).toContain("Pack and send"); expect(busy.actions.findIndex((a) => a.includes("replied"))).toBeLessThan(busy.actions.findIndex((a) => a.includes("outreach draft")));
    const quiet = await composeFounderBriefing(fake({}), now); expect(quiet.actions).toEqual(["Nothing needs a decision this week."]);
  });
  it("site health flags a failing page and reports failed agent runs", async () => {
    vi.stubGlobal("fetch", vi.fn(async (u: string) => ({ status: u.endsWith("/cart") ? 500 : 200 })));
    const r = await composeSiteHealth(fake({ ai_runs: [{ agent_key: "content" }] }), now);
    vi.unstubAllGlobals();
    expect(r.title).toContain("1 page failing"); expect(r.actions[0]).toContain("/cart"); expect(r.summary).toContain("1 agent run failed");
  });
});
