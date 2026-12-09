import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 009 on real PostgreSQL: the ledger cannot double-count or accept website sales, and is invisible to the public and to customers. */
// 020 moved is_admin() to the private schema; replaying an older migration that names it unqualified needs it on the search path
const REPLAY = "set search_path to public, private;\n";
describe.skipIf(!hasPg)("VAT sales ledger (PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(4); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  const ins = (channel: string, ref: string, amount = 1000, extra = "") => db.q(`insert into sales_ledger (channel, external_ref, sold_on, amount_pence${extra ? ", " + extra.split("=")[0] : ""}) values ($1,$2,'2026-03-14',$3${extra ? ", " + extra.split("=")[1] : ""})`, [channel, ref, amount]);

  it("accepts the five ledger channels", async () => {
    for (const c of ["shopify", "tiktok_shop", "wholesale", "in_person", "other"]) await ins(c, `ok-${c}`);
    expect((await db.one<{ n: number }>("select count(*)::int n from sales_ledger")).n).toBe(5);
  });
  it("refuses a website row: website sales come from orders, so they can never be counted twice", async () => {
    await expect(ins("website", "1001")).rejects.toThrow(/sales_ledger_channel_check/);
  });
  it("refuses the same channel and reference twice, but allows the same reference in another channel", async () => {
    await ins("wholesale", "INV-1");
    await expect(ins("wholesale", "INV-1")).rejects.toThrow(/sales_ledger_channel_ref_key/);
    await ins("in_person", "INV-1");
  });
  it("refuses a zero amount, an unknown treatment and an over-long reference; allows a negative credit note", async () => {
    await expect(ins("other", "zero", 0)).rejects.toThrow();
    await expect(ins("other", "bad-treat", 100, "treatment='taxable'")).rejects.toThrow();
    await expect(ins("other", "x".repeat(121))).rejects.toThrow();
    await ins("other", "CN-1", -2500);
    expect((await db.one<{ a: number }>("select amount_pence a from sales_ledger where external_ref='CN-1'")).a).toBe(-2500);
  });
  it("adds supplier and import VAT columns to launch costs, defaulting to zero and never negative", async () => {
    await db.q("insert into launch_items (product_handle) values ('vat-probe')");
    expect(await db.one("select supplier_vat_per_unit_pence s, import_vat_per_unit_pence i from launch_items where product_handle='vat-probe'")).toEqual({ s: 0, i: 0 });
    await expect(db.q("update launch_items set import_vat_per_unit_pence = -1 where product_handle='vat-probe'")).rejects.toThrow();
  });
  it("is re-runnable: applying 009 again changes nothing and loses nothing", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/009_vat_monitoring.sql", "utf8");
    const before = (await db.one<{ n: number }>("select count(*)::int n from sales_ledger")).n;
    await db.q(REPLAY + sql);
    expect((await db.one<{ n: number }>("select count(*)::int n from sales_ledger")).n).toBe(before);
  });
});
