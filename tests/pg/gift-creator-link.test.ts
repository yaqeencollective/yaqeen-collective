import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 021 on real PostgreSQL: a private gift invitation can be linked to a creator record; deleting the creator keeps the invitation; the link is admin-only. */
describe.skipIf(!hasPg)("gift invite to creator link (PostgreSQL)", () => {
  let db: TestDb; let adminId: string; let creatorId: string;
  const invite = (creator: string | null) => db.one<{ id: string }>(
    "insert into gift_invites (token_hash, recipient_label, allowed_handles, value_cap_pence, expires_at, creator_id) values ($1,'Test creator',array['x'],6000, now() + interval '7 days', $2) returning id",
    [Math.random().toString(36).slice(2).padEnd(64, "0"), creator]);
  async function as<T = Record<string, unknown>>(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<{ rows: T[]; error?: string }> {
    const c = await db.pool.connect();
    try {
      await c.query("begin"); await c.query(`set local role ${role}`);
      await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [sub ?? "", role]);
      return { rows: (await c.query(sql)).rows as T[] };
    } catch (e) { return { rows: [], error: (e as Error).message }; } finally { await c.query("rollback").catch(() => {}); c.release(); }
  }
  beforeAll(async () => {
    db = await createTestDb(5);
    adminId = (await db.one<{ id: string }>("insert into auth.users (email) values ('owner@example.invalid') returning id")).id;
    await db.q("insert into admins (user_id, email) values ($1,'owner@example.invalid')", [adminId]);
    creatorId = (await db.one<{ id: string }>("insert into creators (name, platform, handle, code, status) values ('Test','instagram','@test','testcode','agreed') returning id")).id;
  }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("stores the link and joins back to the creator", async () => {
    const i = await invite(creatorId);
    const r = await db.one<{ code: string }>("select c.code from gift_invites g join creators c on c.id = g.creator_id where g.id = $1", [i.id]);
    expect(r.code).toBe("testcode");
  });
  it("allows an invitation with no creator (the old behaviour)", async () => {
    const i = await invite(null);
    expect((await db.one<{ creator_id: string | null }>("select creator_id from gift_invites where id=$1", [i.id])).creator_id).toBeNull();
  });
  it("rejects a link to a creator that does not exist", async () => {
    await expect(invite("00000000-0000-0000-0000-000000000000")).rejects.toThrow(/foreign key|violates/i);
  });
  it("keeps the invitation and empties the link when the creator is deleted", async () => {
    const c = (await db.one<{ id: string }>("insert into creators (name, platform, handle, code, status) values ('Gone','tiktok','@gone','gonecode','prospect') returning id")).id;
    const i = await invite(c);
    await db.q("delete from creators where id=$1", [c]);
    const r = await db.one<{ creator_id: string | null }>("select creator_id from gift_invites where id=$1", [i.id]);
    expect(r.creator_id).toBeNull();
  });
  it("is invisible to the public and to non-admin customers; the admin can read it", async () => {
    await invite(creatorId);
    expect((await as("anon", null, "select creator_id from gift_invites")).error ?? "denied").toMatch(/permission denied|denied/);
    const cust = (await as("authenticated", "11111111-1111-1111-1111-111111111111", "select creator_id from gift_invites")).rows;
    expect(cust).toHaveLength(0);
    const adm = await as("authenticated", adminId, "select creator_id from gift_invites where creator_id is not null");
    expect(adm.rows.length).toBeGreaterThan(0);
  });
  it("running the migration twice changes nothing", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/021_gift_invite_creator_link.sql", "utf8");
    await db.q(sql); await db.q(sql);
    expect(await db.q("select 1 from information_schema.columns where table_name='gift_invites' and column_name='creator_id'")).toHaveLength(1);
  });
});
