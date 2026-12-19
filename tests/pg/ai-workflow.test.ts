import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { runContentPlan, buildHandlers } from "../../src/lib/agents/workflows";
import { enqueue, processQueue } from "../../src/lib/agents/queue";
import type { ProviderCall } from "../../src/lib/ai/generate";

const ENV = { ANTHROPIC_API_KEY: "sk-ant-test-key-not-real-000000000" };
const cta = { type: "explore", text: "See the details" };
const day = (o: object = {}) => ({ day: "mon", channel: "instagram", format: "reel", product_handle: "white-thobe", hook: "Quiet confidence starts here", caption: "A quiet white thobe for Jumu'ah and everyday wear.", audience: "Men dressing for Jumu'ah", objective: "educate", assets: ["site:brand-mark"], cta, ...o });
const video = (o: object = {}) => ({ title: "One thobe, three moments", product_handle: "white-thobe", hook: "Watch it move", beats: ["Fold", "Wear", "Walk"], on_screen_text: ["Designed with intention"], footage_needed: "Vertical close-up of the fabric and a walking shot", audience: "New customers", objective: "acquire", assets: ["site:hero-loop"], cta, ...o });
const car = (o: object = {}) => ({ title: "How to choose a thobe", product_handle: "black-shemagh", hook: "Three things to look for", slides: Array.from({ length: 4 }, () => ({ headline: "Look closely", body: "Fabric, cut and finish." })), audience: "First-time buyers", objective: "educate", assets: ["site:brand-mark"], cta, ...o });
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const pack = (o: object = {}) => JSON.stringify({ days: DAYS.map((d, i) => day({ day: d, product_handle: i % 2 ? "black-shemagh" : "white-thobe" })), videos: [video(), video({ title: "Shemagh folded", product_handle: "black-shemagh" })], carousels: [car(), car({ title: "Thobe guide", product_handle: "white-thobe" })], education: [{ product_handle: "white-thobe", point: "A thobe worn for prayer and daily life." }], ...o });
const prov = (text: string): ProviderCall => async () => ({ ok: true, text, inputTokens: 2400, outputTokens: 1800 });

describe.skipIf(!hasPg)("first model workflow, weekly content plan (PostgreSQL, mocked provider)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>;
  beforeAll(async () => {
    db = await createTestDb(10); adb = pgAdapter(db);
    await db.q("insert into products (handle, title) values ('white-thobe','White thobe'), ('black-shemagh','Black shemagh')");
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const ready = async () => {
    await db.q("delete from content_items; delete from ai_usage; delete from ai_approvals; delete from ai_runs; delete from ai_jobs;");
    await db.q("update ai_budget set monthly_cap_pence=500, daily_cap_pence=100, emergency_pause=false");
    await db.q("update ai_agents set status='active', emergency_stopped=false, allowed_models=array['claude-haiku-5-5'], monthly_cap_pence=300, daily_cap_pence=50, max_cost_per_run_pence=20 where key='content'");
  };
  const job = async () => (await enqueue(adb, { agentKey: "content", workflow: "weekly_content_plan", idempotencyKey: `t-${Math.random()}`, kind: "manual" })).id!;

  it("turns a valid reply into 11 editable calendar drafts (none approved), records tokens and a few pence, and posts nothing", async () => {
    await ready();
    const r = await runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack()) });
    expect(r.drafts).toBe(11);
    const rows = await db.q<{ stage: string; source: string; format: string; approved_at: string | null; publish_state: string; agent_run_id: string; publish_on: string | null }>("select stage, source, format, approved_at, publish_state, agent_run_id, publish_on::text from content_items order by created_at");
    expect(rows).toHaveLength(11);
    expect(rows.every((x) => ["draft", "awaiting_assets"].includes(x.stage) && x.source === "agent" && x.approved_at === null && x.publish_state === "none" && !!x.agent_run_id)).toBe(true);
    expect(rows.filter((x) => x.format === "carousel")).toHaveLength(2);
    expect(rows.filter((x) => x.publish_on).length).toBeGreaterThanOrEqual(5);
    expect(await db.q("select 1 from ai_approvals")).toHaveLength(0);          // the calendar is the approval surface; no duplicate proposals
    // running it again for the same pack adds nothing (no duplicate drafts for the same week)
    const again = await runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack()) });
    expect(again.drafts).toBe(0);
    expect(await db.q("select 1 from content_items")).toHaveLength(11);
    const spent = (await db.one<{ n: number }>("select coalesce(sum(cost_pence),0)::int n from ai_usage")).n;
    expect(spent).toBeLessThanOrEqual(20);
    const run = await db.one<{ status: string; est_cost_pence: number; output: { model: string; input_tokens: number; output_tokens: number; destination: string; counts: { drafts: number } } }>("select status, est_cost_pence, output from ai_runs where workflow='weekly_content_plan'");
    expect(run.status).toBe("succeeded");
    expect(run.output).toMatchObject({ model: "claude-haiku-5-5", input_tokens: 2400, output_tokens: 1800, destination: "content_calendar", counts: { drafts: 11 } });
  });
  it("drops only the bad entries (a stock claim, an unknown product) and keeps the rest", async () => {
    await ready();
    const days = DAYS.map((d) => day({ day: d }));
    days[0] = day({ caption: "In stock and selling fast, order now." }) as never;
    const r = await runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack({ days, carousels: [car(), car({ title: "Thobe guide", product_handle: "white-thobe" }), car({ product_handle: "invented-cloak" })] })) });
    expect(r.drafts).toBe(6 + 2 + 2);
    const run = await db.one<{ output: { dropped: string[] } }>("select output from ai_runs where workflow='weekly_content_plan'");
    expect(run.output.dropped.join()).toMatch(/availability claim/);
  });
  it("discards a pack when too little of it passes the content rules, creating no approvals", async () => {
    await ready();
    const days = DAYS.map((d) => day({ day: d, product_handle: "invented-cloak" }));
    await expect(runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack({ days })) })).rejects.toThrow(/content rules/);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_approvals")).n).toBe(0);
    expect((await db.one<{ status: string }>("select status from ai_runs where workflow='weekly_content_plan'")).status).toBe("failed");
  });
  it("a reply that is not valid JSON creates nothing (invalid output is not retried into something else)", async () => {
    await ready();
    await expect(runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov("Sure! Here is a plan: post lots") })).rejects.toThrow();
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_approvals")).n).toBe(0);
  });
  it("without a key the job is cancelled as blocked: nothing reserved, nothing spent, no retry loop", async () => {
    await ready();
    const id = await job();
    const res = await processQueue(adb, buildHandlers(adb, { ownerEmail: "o@example.invalid", generate: { env: {} } }), { worker: "t", now: new Date() });
    expect(res).toMatchObject({ processed: 1, blocked: 1, retried: 0 });
    expect((await db.one<{ status: string; last_error: string }>("select status, last_error from ai_jobs where id=$1", [id]))).toMatchObject({ status: "cancelled", last_error: expect.stringMatching(/No AI provider/) });
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(0);
  });
  it("with the shipped defaults (paused, £0) the workflow is blocked even with a key", async () => {
    await ready();
    await db.q("update ai_agents set status='paused' where key='content'");
    await expect(runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack()) })).rejects.toThrow(/paused/);
    await db.q("update ai_agents set status='active', monthly_cap_pence=0 where key='content'");
    await expect(runContentPlan(adb, { id: await job() }, { env: ENV, provider: prov(pack()) })).rejects.toThrow(/limit/);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(0);
  });
});

import { regenerateSection } from "../../src/lib/agents/regenerate";
describe.skipIf(!hasPg)("regenerate one section of one calendar item (PostgreSQL, mocked provider)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>; let itemId: string;
  const cat = [{ handle: "white-thobe", title: "White thobe", subtitle: null, type: "Thobe", summary: "A quiet white thobe for everyday wear.", specs: null, highlights: null, status: "purchasable" as const, images: 3 }];
  const item = () => ({ id: itemId, title: "Monday reel", hook: "Quiet confidence", caption: "Old caption", script: null, cta: "See the details", format: "reel", platform: "instagram", pillar: "product_education", product_handles: ["white-thobe"], asset_ids: [], on_screen_text: [] }) as never;
  beforeAll(async () => {
    db = await createTestDb(5); adb = pgAdapter(db);
    await db.q("insert into products (handle, title) values ('white-thobe','White thobe')");
    itemId = (await db.one<{ id: string }>("insert into content_items (pillar, title, hook) values ('product_education','Monday reel','Quiet confidence') returning id")).id;
    await db.q("update ai_budget set monthly_cap_pence=500, daily_cap_pence=100, emergency_pause=false");
    await db.q("update ai_agents set status='active', emergency_stopped=false, allowed_models=array['claude-haiku-5-5'], monthly_cap_pence=300, daily_cap_pence=50, max_cost_per_run_pence=20 where key='content'");
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const p = (text: string): ProviderCall => async () => ({ ok: true, text: JSON.stringify({ text }), inputTokens: 400, outputTokens: 40 });

  it("returns new text for one field, records one small metered call, and saves nothing by itself", async () => {
    const r = await regenerateSection(adb, item(), "hook", cat, [], { deps: { env: ENV, provider: p("A calm white thobe for Jumu'ah") } });
    expect(r).toMatchObject({ ok: true, text: "A calm white thobe for Jumu'ah" });
    expect((await db.one<{ hook: string }>("select hook from content_items where id=$1", [itemId])).hook).toBe("Quiet confidence");
    const u = await db.one<{ n: number; c: number }>("select count(*)::int n, coalesce(sum(cost_pence),0)::int c from ai_usage");
    expect(u.n).toBe(1); expect(u.c).toBeLessThanOrEqual(2);
  });
  it("refuses text that breaks the house style and leaves the item as it was", async () => {
    const r = await regenerateSection(adb, item(), "caption", cat, [], { deps: { env: ENV, provider: p("Buy now! Selling fast") } });
    expect(r).toMatchObject({ ok: false }); expect((r as { error: string }).error).toMatch(/house style/);
    expect((await db.one<{ caption: string | null }>("select caption from content_items where id=$1", [itemId])).caption).toBeNull();
  });
  it("flags an unsourced claim for the founder rather than hiding it", async () => {
    const r = await regenerateSection(adb, item(), "caption", cat, [], { deps: { env: ENV, provider: p("Two layer cotton in best selling quality") } });
    expect(r.ok).toBe(true); expect((r as { flags: string[] }).flags.length).toBeGreaterThan(0);
  });
  it("blocks when the agent is paused: no call, no spend", async () => {
    await db.q("update ai_agents set status='paused' where key='content'"); await db.q("delete from ai_usage");
    const r = await regenerateSection(adb, item(), "cta", cat, [], { deps: { env: ENV, provider: p("Take a closer look") } });
    expect(r).toMatchObject({ ok: false }); expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(0);
  });
});
