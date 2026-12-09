import { beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, one } from "./harness";

let db: PGlite;
const ids: Record<string, string> = {};

async function product(handle: string, opts: { lifecycle?: string; purchasable?: boolean; preorder?: boolean; inv?: number | null } = {}) {
  const p = await one<{ id: string }>(db, "insert into products (handle, title, lifecycle, purchasable, preorder_enabled, status) values ($1,$1,$2,$3,$4,'active') returning id", [handle, opts.lifecycle ?? "live", opts.purchasable ?? true, opts.preorder ?? false]);
  const inv = opts.inv === undefined ? 5 : opts.inv;
  const v = await one<{ id: string }>(db, "insert into product_variants (product_id, title, price_amount, inventory_quantity, available) values ($1,'Default',10,$2,$3) returning id", [p.id, inv, inv === null ? true : inv > 0]);
  ids[handle] = v.id;
  return v.id;
}
const reserve = async (ref: string, items: { variant_id: string; quantity: number }[], ttl = 30) =>
  (await one<{ reserve_stock: Record<string, unknown> }>(db, "select reserve_stock($1, $2::jsonb, $3)", [ref, JSON.stringify(items), ttl])).reserve_stock;
const inv = async (v: string) => (await one<{ inventory_quantity: number | null }>(db, "select inventory_quantity from product_variants where id = $1", [v])).inventory_quantity;

beforeEach(async () => { db = await freshDb(); });

describe("migrations", () => {
  it("apply cleanly in order and leave purchasing off", async () => {
    expect((await one<{ purchasing_enabled: boolean }>(db, "select purchasing_enabled from gift_settings")).purchasing_enabled).toBe(false);
    expect((await one<{ n: string }>(db, "select count(*)::text n from gift_boxes where purchasable")).n).toBe("0");
    expect((await one<{ budget_pence: number }>(db, "select budget_pence from launch_settings")).budget_pence).toBe(30000);
  });
  it("007 is safe to run twice and keeps data", async () => {
    await db.exec("insert into products (handle, title) values ('keep','Keep')");
    const { readFileSync } = await import("node:fs");
    // 020 moved is_admin() to the private schema; older migrations that name it unqualified need it on the search path when replayed
    await db.exec("set search_path to public, private");
    await db.exec(readFileSync("supabase/migrations/007_winter_gifting_launch.sql", "utf8"));
    await db.exec("set search_path to public");
    expect((await one<{ n: string }>(db, "select count(*)::text n from products where handle='keep'")).n).toBe("1");
  });
  it("existing products default to live and purchasable, so nothing changes for them", async () => {
    await db.exec("insert into products (handle, title) values ('old','Old')");
    expect(await one(db, "select lifecycle, purchasable, preorder_enabled from products where handle='old'")).toEqual({ lifecycle: "live", purchasable: true, preorder_enabled: false });
  });
  it("rejects invalid lifecycle and gift category values", async () => {
    await expect(db.exec("insert into products (handle, title, lifecycle) values ('x','x','sold_out')")).rejects.toThrow();
    await expect(db.exec("insert into products (handle, title, gift_category) values ('y','y','sofa')")).rejects.toThrow();
  });
});

describe("shared-SKU stock reservation", () => {
  it("reserves, and a second cart cannot take the same last units", async () => {
    const v = await product("shemagh", { inv: 3 });
    expect((await reserve("a", [{ variant_id: v, quantity: 2 }])).ok).toBe(true);
    const b = await reserve("b", [{ variant_id: v, quantity: 2 }]);
    expect(b.ok).toBe(false);
    expect(b.shortfalls).toEqual([{ variant_id: v, wanted: 2, available: 1, reason: "insufficient" }]);
    expect((await reserve("c", [{ variant_id: v, quantity: 1 }])).ok).toBe(true);
  });
  it("a shemagh bought alone and inside a gift box draw on the same SKU", async () => {
    const v = await product("shemagh", { inv: 2 });
    // one individual line + one box that contains the same shemagh = demand of 2, merged into one reservation
    expect((await reserve("order-1", [{ variant_id: v, quantity: 1 }, { variant_id: v, quantity: 1 }])).ok).toBe(true);
    const next = await reserve("order-2", [{ variant_id: v, quantity: 1 }]);
    expect(next.ok).toBe(false);
    expect((await one<{ n: string }>(db, "select count(*)::text n from stock_reservations where ref='order-1'")).n).toBe("1");
  });
  it("is all-or-nothing across a cart", async () => {
    const a = await product("a", { inv: 5 });
    const b = await product("b", { inv: 1 });
    const r = await reserve("x", [{ variant_id: a, quantity: 2 }, { variant_id: b, quantity: 2 }]);
    expect(r.ok).toBe(false);
    expect((await one<{ n: string }>(db, "select count(*)::text n from stock_reservations")).n).toBe("0");
  });
  it("refuses upcoming, un-purchasable and sold-out products and unknown variants", async () => {
    const soon = await product("djellaba", { lifecycle: "coming_soon", purchasable: false, inv: 50 });
    const gated = await product("gated", { lifecycle: "live", purchasable: false, inv: 50 });
    const sold = await product("sold", { inv: 0 });
    const reasons = async (v: string) => ((await reserve("r" + v, [{ variant_id: v, quantity: 1 }])).shortfalls as { reason: string }[])[0].reason;
    expect(await reasons(soon)).toBe("not_for_sale");
    expect(await reasons(gated)).toBe("not_for_sale");
    expect(await reasons(sold)).toBe("sold_out");
    expect(((await reserve("z", [{ variant_id: "00000000-0000-0000-0000-000000000000", quantity: 1 }])).shortfalls as { reason: string }[])[0].reason).toBe("unknown");
  });
  it("is idempotent per ref and rejects bad quantities", async () => {
    const v = await product("s", { inv: 5 });
    await reserve("same", [{ variant_id: v, quantity: 3 }]);
    expect((await reserve("same", [{ variant_id: v, quantity: 3 }])).idempotent).toBe(true);
    expect((await reserve("q", [{ variant_id: v, quantity: 3 }, { variant_id: v, quantity: -3 }])).ok).toBe(false);
    expect((await reserve("", [{ variant_id: v, quantity: 1 }])).ok).toBe(false);
  });
  it("untracked inventory is never limited", async () => {
    const v = await product("untracked", { inv: null });
    expect((await reserve("big", [{ variant_id: v, quantity: 999 }])).ok).toBe(true);
  });
  it("expired holds free the stock again; release does too", async () => {
    const v = await product("s", { inv: 1 });
    await reserve("old", [{ variant_id: v, quantity: 1 }], 1);
    await db.exec("update stock_reservations set expires_at = now() - interval '1 minute'");
    expect((await reserve("new", [{ variant_id: v, quantity: 1 }])).ok).toBe(true);
    expect(Number((await one<{ expire_reservations: number }>(db, "select expire_reservations()")).expire_reservations)).toBe(1);
    expect(Number((await one<{ release_reservation: number }>(db, "select release_reservation('new')")).release_reservation)).toBe(1);
    expect((await reserve("third", [{ variant_id: v, quantity: 1 }])).ok).toBe(true);
  });
  it("carts for the last unit queued one after another: exactly one wins (PGlite is single-connection: real parallelism is tested in tests/pg)", async () => {
    const v = await product("last", { inv: 1 });
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => reserve("c" + i, [{ variant_id: v, quantity: 1 }])));
    expect(results.filter((r) => r.ok).length).toBe(1);
  });
});

describe("commit and order storage", () => {
  const cart = (v: string) => ({
    lines: [{ variantId: v, quantity: 1, name: "Shemagh", unitPence: 2499 }],
    bundles: [{ boxId: "large", presetKey: "royal", copies: 1, message: "Eid Mubarak", unitPence: 4500, savingPence: 0, components: [{ variantId: v, productHandle: "shemagh", title: "Shemagh", variantTitle: "Default", category: "shemagh", quantity: 1, unitPence: 2499 }] }],
  });
  async function checkout(ref: string, v: string, qty = 2) {
    await db.query("insert into checkout_holds (ref, cart, total_pence, expires_at) values ($1, $2::jsonb, 6999, now() + interval '30 minutes')", [ref, JSON.stringify(cart(v))]);
    return reserve(ref, [{ variant_id: v, quantity: qty }]);
  }
  it("commits stock once, stores bundle components, variants, quantities and message with the order", async () => {
    const v = await product("shemagh", { inv: 5 });
    await checkout("h1", v);
    const res = (await one<{ commit_checkout: { ok: boolean; order_id: string } }>(db, `select commit_checkout('h1','cs_test_1','{"email":"a@example.invalid","total_pence":6999,"shipping_pence":0}'::jsonb)`)).commit_checkout;
    expect(res.ok).toBe(true);
    expect(await inv(v)).toBe(3);
    const bundle = await one<{ box_id: string; preset_key: string; message: string; components: { variantId: string; quantity: number }[] }>(db, "select box_id, preset_key, message, components from order_bundles where order_id = $1", [res.order_id]);
    expect(bundle).toMatchObject({ box_id: "large", preset_key: "royal", message: "Eid Mubarak" });
    expect(bundle.components[0]).toMatchObject({ variantId: v, quantity: 1 });
    expect((await one<{ s: string }>(db, "select status s from checkout_holds where ref='h1'")).s).toBe("completed");
  });
  it("is idempotent when the webhook is delivered twice", async () => {
    const v = await product("shemagh", { inv: 5 });
    await checkout("h1", v);
    await db.query(`select commit_checkout('h1','cs_test_1','{"email":"a@example.invalid","total_pence":6999,"shipping_pence":0}'::jsonb)`);
    const again = (await one<{ commit_checkout: { idempotent: boolean } }>(db, `select commit_checkout('h1','cs_test_1','{"email":"a@example.invalid","total_pence":6999,"shipping_pence":0}'::jsonb)`)).commit_checkout;
    expect(again.idempotent).toBe(true);
    expect(await inv(v)).toBe(3);
    expect((await one<{ n: string }>(db, "select count(*)::text n from orders")).n).toBe("1");
    expect((await one<{ n: string }>(db, "select count(*)::text n from order_bundles")).n).toBe("1");
  });
  it("marks the variant unavailable when the last units are sold", async () => {
    const v = await product("last", { inv: 2 });
    await checkout("h1", v);
    await db.query(`select commit_checkout('h1','cs_1','{"email":"a@b.co","total_pence":100,"shipping_pence":0}'::jsonb)`);
    expect(await inv(v)).toBe(0);
    expect((await one<{ available: boolean }>(db, "select available from product_variants where id=$1", [v])).available).toBe(false);
  });
  it("a hold that expired and lost its stock is flagged for refund instead of overselling", async () => {
    const v = await product("scarce", { inv: 1 });
    await checkout("late", v, 1);
    await db.exec("update stock_reservations set expires_at = now() - interval '5 minutes' where ref='late'");
    await db.exec("update checkout_holds set expires_at = now() - interval '5 minutes' where ref='late'");
    await reserve("rival", [{ variant_id: v, quantity: 1 }]);        // someone else takes the unit after the hold lapsed
    await db.query("select commit_reservation('rival')");
    const res = (await one<{ commit_checkout: { ok: boolean; oversold: unknown[] } }>(db, `select commit_checkout('late','cs_late','{"email":"a@b.co","total_pence":100,"shipping_pence":0}'::jsonb)`)).commit_checkout;
    expect(res.ok).toBe(false);
    expect(res.oversold).toHaveLength(1);
    expect(await inv(v)).toBe(0);   // never negative
  });
  it("pre-order demand is counted but never drawn below zero", async () => {
    const v = await product("pre", { inv: 0, preorder: true });
    expect((await reserve("p1", [{ variant_id: v, quantity: 4 }])).ok).toBe(true);
    await db.query("select commit_reservation('p1')");
    expect(await inv(v)).toBe(0);
  });
  it("unknown hold is refused", async () => {
    expect((await one<{ commit_checkout: { ok: boolean } }>(db, `select commit_checkout('nope','cs','{"email":"a@b.co","total_pence":1,"shipping_pence":0}'::jsonb)`)).commit_checkout.ok).toBe(false);
  });
});

describe("waiting list table", () => {
  it("de-duplicates per person and request, keeps consent separate, forces lowercase email", async () => {
    const ins = (email: string, key: string) => db.query("insert into waitlist_entries (kind, email, product_handle, dedupe_key) values ('product',$1,'dj',$2) on conflict (email, dedupe_key) do nothing", [email, key]);
    await ins("a@example.invalid", "product:dj:-:-");
    await ins("a@example.invalid", "product:dj:-:-");
    await ins("a@example.invalid", "product:dj:Black:M");
    expect((await one<{ n: string }>(db, "select count(*)::text n from waitlist_entries")).n).toBe("2");
    expect((await one<{ consent: boolean }>(db, "select consent from waitlist_entries limit 1")).consent).toBe(false);
    await expect(db.query("insert into waitlist_entries (kind, email, dedupe_key) values ('product','A@Example.invalid','k')")).rejects.toThrow();
    await expect(db.query("insert into waitlist_entries (kind, email, dedupe_key) values ('other','a@b.co','k')")).rejects.toThrow();
  });
});

describe("access", () => {
  it("anon and authenticated cannot call stock functions or read launch data", async () => {
    await db.exec("set role anon");
    await expect(db.query("select reserve_stock('x','[]'::jsonb)")).rejects.toThrow(/permission denied/);
    expect((await db.query("select * from waitlist_entries")).rows).toEqual([]);   // RLS: visible to administrators only
    await db.exec("reset role");
    await db.exec("set role authenticated");
    await expect(db.query(`select commit_checkout('x','y','{"email":"z","total_pence":1,"shipping_pence":0}'::jsonb)`)).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
  });
});
