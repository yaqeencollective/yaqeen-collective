import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 032 on real PostgreSQL: a variant's pre-order limit can never be exceeded, a refused basket changes nothing, repeats are idempotent. */
describe.skipIf(!hasPg)("pre-order capacity (migration 032)", () => {
  let db: TestDb; let vBlack: string; let vNavy: string; let vNormal: string;
  beforeAll(async () => {
    db = await createTestDb(10);
    const p = await db.one<{ id: string }>("insert into products (handle, title, available, purchasable, preorder_enabled) values ('djellaba','Djellaba', true, true, true) returning id");
    const n = await db.one<{ id: string }>("insert into products (handle, title, available, purchasable) values ('kufi','Kufi', true, true) returning id");
    vBlack = (await db.one<{ id: string }>("insert into product_variants (product_id, title, price_amount) values ($1,'Black / M', 44.99) returning id", [p.id])).id;
    vNavy = (await db.one<{ id: string }>("insert into product_variants (product_id, title, price_amount) values ($1,'Navy / M', 44.99) returning id", [p.id])).id;
    vNormal = (await db.one<{ id: string }>("insert into product_variants (product_id, title, price_amount, inventory_quantity) values ($1,'One size', 20, 5) returning id", [n.id])).id;
    await db.q("insert into preorder_capacity (variant_id, capacity) values ($1, 2), ($2, 5)", [vBlack, vNavy]);
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const take = async (ref: string, items: { variant_id: string; quantity: number }[]) => (await db.one<{ r: { ok: boolean; reason?: string } }>("select preorder_allocate($1, $2::jsonb) as r", [ref, JSON.stringify(items)])).r;
  const alloc = async (v: string) => (await db.one<{ allocated: number }>("select allocated from preorder_capacity where variant_id=$1", [v])).allocated;

  it("allocates up to the limit and refuses beyond it", async () => {
    expect((await take("ref-aaaaaaaa", [{ variant_id: vBlack, quantity: 1 }])).ok).toBe(true);
    expect((await take("ref-bbbbbbbb", [{ variant_id: vBlack, quantity: 1 }])).ok).toBe(true);
    expect(await take("ref-cccccccc", [{ variant_id: vBlack, quantity: 1 }])).toMatchObject({ ok: false, reason: "no_room" }); expect(await alloc(vBlack)).toBe(2);
  });
  it("is idempotent for the same checkout reference", async () => { expect((await take("ref-aaaaaaaa", [{ variant_id: vBlack, quantity: 1 }])).ok).toBe(true); expect(await alloc(vBlack)).toBe(2); });
  it("a basket that cannot be fully allocated changes nothing, and other products in it are ignored", async () => {
    const r = await take("ref-dddddddd", [{ variant_id: vNavy, quantity: 2 }, { variant_id: vBlack, quantity: 1 }, { variant_id: vNormal, quantity: 1 }]);
    expect(r).toMatchObject({ ok: false, reason: "no_room" }); expect(await alloc(vNavy)).toBe(0);                // Navy was NOT taken
    expect((await take("ref-eeeeeeee", [{ variant_id: vNavy, quantity: 2 }, { variant_id: vNormal, quantity: 1 }])).ok).toBe(true); expect(await alloc(vNavy)).toBe(2);
  });
  it("refuses a pre-order variant that has no limit set", async () => {
    const p = await db.one<{ id: string }>("select product_id as id from product_variants where id=$1", [vBlack]);
    const v = (await db.one<{ id: string }>("insert into product_variants (product_id, title, price_amount) values ($1,'Black / L', 44.99) returning id", [p.id])).id;
    expect(await take("ref-ffffffff", [{ variant_id: v, quantity: 1 }])).toMatchObject({ ok: false, reason: "no_capacity_set" });
  });
  it("two simultaneous buyers cannot both take the last unit", async () => {
    await db.q("update preorder_capacity set capacity = 5 where variant_id=$1", [vNavy]);                        // 2 allocated, 3 free
    const r = await Promise.all([take("ref-race-0001", [{ variant_id: vNavy, quantity: 2 }]), take("ref-race-0002", [{ variant_id: vNavy, quantity: 2 }])]);
    expect(r.filter((x) => x.ok)).toHaveLength(1); expect(await alloc(vNavy)).toBe(4);
  });
  it("release returns the units once and only once", async () => {
    expect((await db.one<{ n: number }>("select preorder_release('ref-aaaaaaaa') as n")).n).toBe(1);
    expect((await db.one<{ n: number }>("select preorder_release('ref-aaaaaaaa') as n")).n).toBe(0);
    expect(await alloc(vBlack)).toBe(1); expect((await take("ref-gggggggg", [{ variant_id: vBlack, quantity: 1 }])).ok).toBe(true);
  });
  it("bad input never allocates, and the public cannot call or read anything", async () => {
    expect((await take("x", [{ variant_id: vBlack, quantity: 1 }])).ok).toBe(false); expect((await take("ref-hhhhhhhh", [{ variant_id: vBlack, quantity: 9 }])).ok).toBe(false);
    for (const q of ["select preorder_allocate('ref-anonanon','[]'::jsonb)", "select * from preorder_capacity", "select preorder_release('ref-anonanon')"]) {
      const c = await db.pool.connect();
      try { await c.query("begin"); await c.query("set local role anon"); await expect(c.query(q)).rejects.toThrow(); } finally { await c.query("rollback").catch(() => {}); c.release(); }
    }
  });
});
