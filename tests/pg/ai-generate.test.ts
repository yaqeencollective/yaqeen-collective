import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { generate, providerStatus, type ProviderCall } from "../../src/lib/ai/generate";

/** The AI layer against the REAL spend guard (migration 017) on PostgreSQL: the guard, not the app, is what stops overspend. */
describe.skipIf(!hasPg)("AI generate() with the real spend guard (PostgreSQL)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>;
  const ENV = { ANTHROPIC_API_KEY: "sk-ant-test-key-not-real-000000000" };
  const base = { agentKey: "content", workflow: "weekly_content_plan", system: "You plan content.", user: "Plan the week." };
  const reply = (i = 400, o = 150): ProviderCall => async () => ({ ok: true, text: "plan", inputTokens: i, outputTokens: o });
  const total = async () => (await db.one<{ n: number }>("select coalesce(sum(cost_pence),0)::int n from ai_usage")).n;
  const reset = async (o: { monthly?: number; daily?: number; agentMonthly?: number; agentDaily?: number } = {}) => {
    await db.q("delete from ai_usage"); // test-only cleanup of a throwaway database
    await db.q("update ai_budget set monthly_cap_pence = $1, daily_cap_pence = $2, emergency_pause = false, provider_caps = '{}'::jsonb", [o.monthly ?? 500, o.daily ?? 500]);
    await db.q("update ai_agents set status='active', emergency_stopped=false, allowed_models=array['claude-haiku-5-5'], monthly_cap_pence=$1, daily_cap_pence=$2, max_cost_per_run_pence=null, max_requests_per_run=5 where key='content'", [o.agentMonthly ?? 500, o.agentDaily ?? 500]);
  };
  beforeAll(async () => { db = await createTestDb(30); adb = pgAdapter(db); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("with the shipped defaults (paused, £0) nothing can be reserved or spent", async () => {
    const r = await generate(adb, base, { env: ENV, provider: reply() });
    expect(r).toMatchObject({ ok: false, reason: "paused" });
    await db.q("update ai_agents set status='active', allowed_models=array['claude-haiku-5-5'] where key='content'");
    const r2 = await generate(adb, base, { env: ENV, provider: reply() });
    expect(r2).toMatchObject({ ok: false, reason: "budget" });
    expect(await total()).toBe(0);
  });
  it("a successful call is stored at its real cost, below the reservation", async () => {
    await reset();
    const r = await generate(adb, base, { env: ENV, provider: reply(400, 150) });
    expect(r.ok).toBe(true);
    const row = await db.one<{ cost_pence: number; actual_cost_pence: number; input_tokens: number; kind: string }>("select cost_pence, actual_cost_pence, input_tokens, kind from ai_usage");
    expect(row).toMatchObject({ input_tokens: 400, kind: "model" });
    expect(row.cost_pence).toBe(row.actual_cost_pence);
  });
  it("20 concurrent calls with room for only a few: the cap is never passed", async () => {
    await reset({ monthly: 3, daily: 3, agentMonthly: 3, agentDaily: 3 });
    let calls = 0;
    const provider: ProviderCall = async () => { calls++; await new Promise((r) => setTimeout(r, 15)); return { ok: true, text: "x", inputTokens: 100, outputTokens: 50 }; };
    const results = await Promise.all(Array.from({ length: 20 }, () => generate(adb, base, { env: ENV, provider })));
    const done = results.filter((r) => r.ok).length;
    expect(done).toBeGreaterThan(0);
    expect(done).toBeLessThan(20);
    expect(calls).toBe(done); // every refused request was refused BEFORE any provider call
    expect(await total()).toBeLessThanOrEqual(3);
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.reason === "budget")).toBe(true);
  });
  it("emergency pause and agent emergency stop block new calls immediately", async () => {
    await reset();
    await db.q("update ai_budget set emergency_pause = true");
    expect(await generate(adb, base, { env: ENV, provider: reply() })).toMatchObject({ ok: false, reason: "paused" });
    await db.q("update ai_budget set emergency_pause = false; update ai_agents set emergency_stopped = true where key='content'");
    expect(await generate(adb, base, { env: ENV, provider: reply() })).toMatchObject({ ok: false, reason: "paused" });
    expect(await total()).toBe(0);
  });
  it("enforces the daily cap separately from the monthly cap", async () => {
    await reset({ monthly: 500, daily: 1, agentMonthly: 500, agentDaily: 500 });
    expect((await generate(adb, base, { env: ENV, provider: reply(100, 20) })).ok).toBe(true);
    expect(await generate(adb, base, { env: ENV, provider: reply(100, 20) })).toMatchObject({ ok: false, reason: "budget" });
  });
  it("enforces the provider cap", async () => {
    await reset();
    await db.q("update ai_budget set provider_caps = '{\"anthropic\": 0}'::jsonb");
    expect(await generate(adb, base, { env: ENV, provider: reply() })).toMatchObject({ ok: false, reason: "budget", message: expect.stringMatching(/provider/) });
  });
  it("enforces the per-run cost limit and the per-run request limit", async () => {
    await reset();
    await db.q("update ai_agents set max_cost_per_run_pence = 1 where key='content'");
    const run = (await db.one<{ id: string }>("insert into ai_runs (agent_key, trigger) values ('content','manual') returning id")).id;
    expect((await generate(adb, { ...base, runId: run }, { env: ENV, provider: reply(50, 10) })).ok).toBe(true);
    expect(await generate(adb, { ...base, runId: run }, { env: ENV, provider: reply(50, 10) })).toMatchObject({ ok: false, reason: "budget" });
    await db.q("update ai_agents set max_cost_per_run_pence = null, max_requests_per_run = 1 where key='content'");
    expect(await generate(adb, { ...base, runId: run }, { env: ENV, provider: reply() })).toMatchObject({ ok: false, reason: "request_limit" });
  });
  it("a provider failure is refunded in the database, and a timeout keeps its reservation", async () => {
    await reset();
    await generate(adb, base, { env: ENV, provider: async () => ({ ok: false, status: 401, retryable: false, message: "provider 401" }) });
    expect(await total()).toBe(0);
    await generate(adb, base, { env: ENV, provider: async () => ({ ok: false, status: null, retryable: false, message: "timeout" }) });
    expect(await total()).toBeGreaterThan(0);
  });
  it("is 'connected' only after a call has really succeeded", async () => {
    await reset();
    await db.q("delete from ai_usage");
    expect(await providerStatus(adb, ENV)).toMatchObject({ keyPresent: true, connected: false });
    expect(await providerStatus(adb, {})).toMatchObject({ keyPresent: false, connected: false });
    await generate(adb, base, { env: ENV, provider: reply() });
    expect(await providerStatus(adb, ENV)).toMatchObject({ connected: true });
    expect(await providerStatus(adb, {})).toMatchObject({ connected: false }); // key removed: not connected
  });
});
