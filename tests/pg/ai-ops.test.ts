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

describe.skipIf(!hasPg)("Reviews system (migration 016, PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(4); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const order = async () => (await db.one<{ id: string }>("insert into orders (email, total_pence, payment_status) values ('x@example.invalid', 5000, 'paid') returning id")).id;
  const hash = (c: string) => c.repeat(64).slice(0, 64);

  it("keeps existing reviews untouched and adds safe defaults", async () => {
    await db.q("insert into reviews (rating, body, author_name, source, source_ref, status) values (5, 'Great', 'Amina K.', 'judgeme', 'jm-1', 'approved')");
    const { readFileSync } = await import("node:fs");
    await db.q(readFileSync("supabase/migrations/016_reviews_system.sql", "utf8"));
    const r = await db.one<{ n: number; name_style: string; helpful_count: number; photos_approved: boolean }>("select count(*)::int n, min(name_style) name_style, min(helpful_count) helpful_count, bool_or(photos_approved) photos_approved from reviews");
    expect(r).toMatchObject({ n: 1, name_style: "first_initial", helpful_count: 0, photos_approved: false });
    expect((await db.one<{ n: number }>("select count(*)::int n from pg_policies where tablename in ('review_settings','review_requests','review_optouts','review_product_suggestions')")).n).toBe(4);
  });
  it("starts with review requests switched off and no delivery guess", async () => {
    expect(await db.one<{ requests_enabled: boolean; request_delay_days: number; reminder_delay_days: number; estimated_delivery_days: number | null }>("select * from review_settings")).toMatchObject({ requests_enabled: false, request_delay_days: 3, reminder_delay_days: 7, estimated_delivery_days: null });
  });
  it("allows one verified review per product per order, and one request per product per order", async () => {
    const o = await order();
    await db.q("insert into reviews (order_id, product_handle, rating, body, author_name, source, verified_purchase) values ($1,'p1',5,'Nice','A.','site',true)", [o]);
    await expect(db.q("insert into reviews (order_id, product_handle, rating, body, author_name, source) values ($1,'p1',4,'Again','A.','site')", [o])).rejects.toThrow(/reviews_order_product_key/);
    await db.q("insert into reviews (order_id, product_handle, rating, body, author_name, source) values ($1,'p2',4,'Other product','A.','site')", [o]);
    await db.q("insert into review_requests (order_id, product_handle, token_hash, send_after, expires_at) values ($1,'p1',$2, now(), now() + interval '60 days')", [o, hash("a")]);
    await expect(db.q("insert into review_requests (order_id, product_handle, token_hash, send_after, expires_at) values ($1,'p1',$2, now(), now())", [o, hash("b")])).rejects.toThrow();
    await expect(db.q("insert into review_requests (order_id, product_handle, token_hash, send_after, expires_at) values ($1,'p3',$2, now(), now())", [o, hash("a")])).rejects.toThrow(/review_requests_token_key/);
  });
  it("rejects malformed tokens, statuses and Place IDs", async () => {
    const o = await order();
    await expect(db.q("insert into review_requests (order_id, product_handle, token_hash, send_after, expires_at) values ($1,'p',$2, now(), now())", [o, "short"])).rejects.toThrow();
    await expect(db.q("insert into review_requests (order_id, product_handle, token_hash, status, send_after, expires_at) values ($1,'p',$2,'paid', now(), now())", [o, hash("c")])).rejects.toThrow();
    await expect(db.q("insert into review_settings (id, google_place_id) values (false, 'x')")).rejects.toThrow();
    await expect(db.q("select 1 from review_settings where google_place_id = 'ok'")).resolves.toBeTruthy();
  });
  it("cannot remove an order that has a review request, and cannot be read by the public", async () => {
    const o = await order();
    await db.q("insert into review_requests (order_id, product_handle, token_hash, send_after, expires_at) values ($1,'p',$2, now(), now())", [o, hash("d")]);
    await expect(db.q("delete from orders where id = $1", [o])).rejects.toThrow();   // restrict: an order with a review request cannot be removed
    for (const role of ["anon", "authenticated"]) {
      const c = await db.pool.connect();
      try {
        await c.query(`set role ${role}`);
        for (const t of ["review_requests", "review_optouts", "review_settings", "review_product_suggestions"]) expect(await c.query(`select count(*)::int n from ${t}`).then((r) => r.rows[0].n, () => 0)).toBe(0);
      } finally { await c.query("reset role").catch(() => {}); c.release(); }
    }
  });
  it("keeps the review-photos bucket private", async () => {
    expect((await db.one<{ public: boolean }>("select public from storage.buckets where id = 'review-photos'")).public).toBe(false);
  });
});

describe.skipIf(!hasPg)("Agent runtime writes (PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(4); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("accepts exactly the rows the weekly report agent writes, at zero spend, and the approval stays one-way", async () => {
    await db.q("update ai_agents set status = 'active' where key = 'insights'"); // a rules agent needs no cap
    await db.q("insert into ai_schedules (agent_key, label, cron, enabled) values ('insights', 'Weekly report', 'weekly@1@6', true)");
    const [run] = await db.q<{ id: string }>("insert into ai_runs (agent_key, trigger) values ('insights','schedule') returning id");
    const payload = JSON.stringify({ summary: "2 things for you this week.", actions: ["Pack and post 2 paid orders."], facts: ["No sales yet."] });
    const [ap] = await db.q<{ id: string; status: string }>("insert into ai_approvals (agent_key, run_id, kind, title, payload) values ('insights',$1,'report','Weekly report, 2026-12-07',$2::jsonb) returning id, status", [run.id, payload]);
    expect(ap.status).toBe("proposed");
    await db.q("update ai_runs set status = 'succeeded', summary = '2 things for you this week.', finished_at = now() where id = $1", [run.id]);
    await db.q("update ai_approvals set status = 'approved', decided_by = 'admin:test', decided_at = now() where id = $1", [ap.id]);
    await expect(db.q("update ai_approvals set status = 'proposed' where id = $1", [ap.id])).rejects.toThrow(/Invalid approval transition/);
    const [{ n }] = await db.q<{ n: number }>("select count(*)::int as n from ai_usage");
    expect(n).toBe(0);
  });
  it("refuses an unreadable run status or an over-long error, so a failure is always recorded safely", async () => {
    await expect(db.q("insert into ai_runs (agent_key, trigger, status) values ('insights','schedule','weird')")).rejects.toThrow();
    await expect(db.q("insert into ai_runs (agent_key, trigger, error) values ('insights','manual', repeat('x', 1001))")).rejects.toThrow();
  });
});
