import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 014 on real PostgreSQL: the spend cap is a hard stop, approvals cannot be skipped, and nothing is public. */
describe.skipIf(!hasPg)("AI operations foundation (PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(4); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  const spend = (agent: string, pence: number, at = "now()") => db.q(`insert into ai_usage (agent_key, provider, model, cost_pence, occurred_at) values ($1,'test','model-x',$2,${at})`, [agent, pence]);

  it("seeds the planned agents paused, propose-only, with a zero cap", async () => {
    const rows = await db.q<{ status: string; autonomy: string; monthly_cap_pence: number }>("select status, autonomy, monthly_cap_pence from ai_agents");
    expect(rows.length).toBe(5);
    expect(rows.every((r) => r.status === "paused" && r.autonomy === "propose_only" && r.monthly_cap_pence === 0)).toBe(true);
  });
  it("refuses any spend while the cap is zero", async () => {
    await expect(spend("content", 1)).rejects.toThrow(/cap reached/);
  });
  it("allows spend up to the overall and agent caps, then refuses the next penny", async () => {
    await db.q("update ai_budget set monthly_cap_pence = 1000");
    await db.q("update ai_agents set monthly_cap_pence = 600 where key = 'content'");
    await spend("content", 600);
    await expect(spend("content", 1)).rejects.toThrow(/agent/);
    await db.q("update ai_agents set monthly_cap_pence = 900 where key = 'insights'");
    await spend("insights", 400);
    await expect(spend("insights", 1)).rejects.toThrow(/overall/);
  });
  it("counts spend per calendar month: last month's spend neither blocks nor uses up this month", async () => {
    await spend("insights", 10, "now() - interval '40 days'"); // this month is full (1000 of 1000) but that month is empty
    await expect(spend("insights", 1)).rejects.toThrow(/cap reached/);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(3);
  });
  it("lets an agent only propose, and makes a decision one-way", async () => {
    await expect(db.q("insert into ai_approvals (agent_key, kind, title, status, decided_by, decided_at) values ('content','email_draft','x1','approved','a',now())")).rejects.toThrow(/only propose/);
    const a = await db.one<{ id: string }>("insert into ai_approvals (agent_key, kind, title) values ('content','social_post','Post') returning id");
    await expect(db.q("update ai_approvals set status='executed' where id=$1", [a.id])).rejects.toThrow(/Invalid approval transition/);
    await expect(db.q("update ai_approvals set status='approved' where id=$1", [a.id])).rejects.toThrow(); // needs decided_by
    await db.q("update ai_approvals set status='approved', decided_by='support@yaqeencollective.com', decided_at=now() where id=$1", [a.id]);
    await db.q("update ai_approvals set status='executed' where id=$1", [a.id]);
    await expect(db.q("update ai_approvals set status='proposed' where id=$1", [a.id])).rejects.toThrow(/Invalid approval transition/);
  });
  it("is private: anon and ordinary signed-in users read nothing", async () => {
    for (const role of ["anon", "authenticated"]) {
      const c = await db.pool.connect();
      try {
        await c.query(`set role ${role}`);
        for (const t of ["ai_agents", "ai_usage", "ai_approvals", "ai_runs", "ai_schedules", "ai_budget", "attribution_touches"]) {
          const n = await c.query(`select count(*)::int n from ${t}`).then((r) => r.rows[0].n, () => 0);
          expect(n).toBe(0);
        }
      } finally { await c.query("reset role").catch(() => {}); c.release(); }
    }
  });
  it("is re-runnable", async () => {
    const { readFileSync } = await import("node:fs");
    await db.q(readFileSync("supabase/migrations/014_ai_operations_foundation.sql", "utf8"));
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_agents")).n).toBe(5);
  });
});

describe.skipIf(!hasPg)("Creators and content plan (migration 015, PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(4); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("seeds the Ramadan plan once, and re-applying changes nothing", async () => {
    const { readFileSync } = await import("node:fs");
    const n = (await db.one<{ n: number }>("select count(*)::int n from content_plan")).n;
    expect(n).toBeGreaterThanOrEqual(10);
    await db.q(readFileSync("supabase/migrations/015_creators_and_content_plan.sql", "utf8"));
    expect((await db.one<{ n: number }>("select count(*)::int n from content_plan")).n).toBe(n);
  });
  it("re-applying keeps exactly one admin policy per table and loses no rows", async () => {
    const { readFileSync } = await import("node:fs");
    await db.q("insert into creators (code, name) values ('keep_me','Keep')");
    const before = (await db.one<{ n: number }>("select count(*)::int n from creators")).n;
    await db.q(readFileSync("supabase/migrations/015_creators_and_content_plan.sql", "utf8"));
    expect((await db.one<{ n: number }>("select count(*)::int n from creators")).n).toBe(before);
    const pol = await db.one<{ n: number }>("select count(*)::int n from pg_policies where tablename in ('creators','content_plan')");
    expect(pol.n).toBe(2);
  });
  it("keeps creator codes unique and lower-case", async () => {
    await db.q("insert into creators (code, name) values ('amina_k','Amina')");
    await expect(db.q("insert into creators (code, name) values ('amina_k','Other')")).rejects.toThrow(/creators_code_key/);
    await expect(db.q("insert into creators (code, name) values ('AMINA_K','Other')")).rejects.toThrow(/creators_code_check/);
    for (const bad of ["a", "has space", "-lead", "x".repeat(33)]) await expect(db.q("insert into creators (code, name) values ($1,'x')", [bad])).rejects.toThrow();
  });
  it("bounds commission and refuses unknown statuses", async () => {
    await expect(db.q("insert into creators (code, name, commission_bps) values ('c1','x',5001)")).rejects.toThrow();
    await expect(db.q("insert into creators (code, name, status) values ('c2','x','paid')")).rejects.toThrow();
    await db.q("insert into creators (code, name, commission_bps) values ('c3','x',1000)");
  });
  it("is private: anon and signed-in users read nothing", async () => {
    for (const role of ["anon", "authenticated"]) {
      const c = await db.pool.connect();
      try {
        await c.query(`set role ${role}`);
        for (const t of ["creators", "content_plan"]) expect(await c.query(`select count(*)::int n from ${t}`).then((r) => r.rows[0].n, () => 0)).toBe(0);
      } finally { await c.query("reset role").catch(() => {}); c.release(); }
    }
  });
});
