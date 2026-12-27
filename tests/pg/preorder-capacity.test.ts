import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 032 on real PostgreSQL: the last unit can only be taken once, repeats are idempotent, release gives the unit back. */
describe.skipIf(!hasPg)("pre-order capacity (migration 032)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(10); await db.q("insert into preorder_capacity (campaign, colour, size, capacity) values ('winter-drop','Black','M',2)"); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const take = async (qty: number, ref: string) => (await db.one<{ ok: boolean }>("select preorder_allocate('winter-drop','Black','M',$1,$2) as ok", [qty, ref])).ok;
  const row = () => db.one<{ allocated: number }>("select allocated from preorder_capacity where colour='Black' and size='M'");

  it("allocates up to capacity and refuses beyond it", async () => {
    expect(await take(1, "ref-aaaaaaaa")).toBe(true); expect(await take(1, "ref-bbbbbbbb")).toBe(true); expect(await take(1, "ref-cccccccc")).toBe(false);
    expect((await row()).allocated).toBe(2);
  });
  it("is idempotent for the same checkout reference (a retried webhook or double click never double counts)", async () => {
    expect(await take(1, "ref-aaaaaaaa")).toBe(true); expect((await row()).allocated).toBe(2);
  });
  it("two simultaneous buyers cannot both take the last unit", async () => {
    await db.q("update preorder_capacity set capacity = 3");
    const r = await Promise.all([take(1, "ref-race-0001"), take(1, "ref-race-0002")]);
    expect(r.filter(Boolean)).toHaveLength(1); expect((await row()).allocated).toBe(3);
  });
  it("release returns the unit once and only once", async () => {
    expect((await db.one<{ ok: boolean }>("select preorder_release('ref-aaaaaaaa') as ok")).ok).toBe(true);
    expect((await db.one<{ ok: boolean }>("select preorder_release('ref-aaaaaaaa') as ok")).ok).toBe(false);
    expect((await row()).allocated).toBe(2); expect(await take(1, "ref-dddddddd")).toBe(true);
  });
  it("is not callable or readable by the public", async () => {
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query("set local role anon");
      await expect(c.query("select preorder_allocate('winter-drop','Black','M',1,'ref-anonanon')")).rejects.toThrow();
      await c.query("rollback"); await c.query("begin"); await c.query("set local role anon");
      await expect(c.query("select * from preorder_capacity")).rejects.toThrow();
    } finally { await c.query("rollback").catch(() => {}); c.release(); }
  });
});
