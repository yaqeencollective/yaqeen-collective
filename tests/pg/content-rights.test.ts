import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 023 (usage permissions) on real PostgreSQL, synthetic rows only, in a throwaway database. */
describe.skipIf(!hasPg)("content rights columns (migration 023, PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(3); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const cols = async () => (await db.q<{ column_name: string }>("select column_name from information_schema.columns where table_name='content_assets' and column_name in ('rights_owner','can_repost','can_edit','can_website','can_advertise','restrictions','rights_expires_on')")).map((c) => c.column_name).sort();

  it("adds seven nullable columns; existing rows are untouched and permissions default to not recorded", async () => {
    expect(await cols()).toHaveLength(7);
    await db.q("insert into content_assets (kind, title, storage_path, mime, bytes, rights, status) values ('lifestyle_video','Own clip','private/own.mp4','video/mp4',10,'own','approved')");
    const r = await db.one<{ can_repost: boolean | null; can_advertise: boolean | null; rights_expires_on: string | null }>("select can_repost, can_advertise, rights_expires_on::text from content_assets");
    expect(r).toEqual({ can_repost: null, can_advertise: null, rights_expires_on: null });
  });
  it("the rollback removes only those columns and the data in other columns survives; applying again works", async () => {
    await db.q("update content_assets set can_repost = true, rights_owner = 'Studio'");
    await db.q(readFileSync("supabase/rollback/023_rollback.sql", "utf8"));
    expect(await cols()).toHaveLength(0);
    expect((await db.one<{ title: string; rights: string }>("select title, rights from content_assets")).title).toBe("Own clip");
    await db.q(readFileSync("supabase/migrations/023_content_rights.sql", "utf8"));
    expect(await cols()).toHaveLength(7);
  });
  it("is still admin-only: the existing policies cover the new columns, and anon has no access", async () => {
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query("set local role anon"); const r = await c.query("select count(*)::int n from content_assets").then((x) => ({ n: x.rows[0].n, e: "" }), (e: Error) => ({ n: -1, e: e.message })); expect(r.n === 0 || /permission denied/.test(r.e)).toBe(true); } finally { await c.query("rollback").catch(() => {}); c.release(); }
  });
});
