/**
 * Real PostgreSQL (separate connections), not PGlite: PGlite is single-connection, so it cannot show two customers racing for the
 * last unit. These tests run only when PG_TEST_URL points at a throwaway cluster (see scripts/pg-test.sh); they create their own
 * database, apply migrations 001-009, and drop it afterwards. NEVER point PG_TEST_URL at a real Supabase project.
 */
import { Pool } from "pg";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

export const PG_URL = process.env.PG_TEST_URL ?? "";
export const hasPg = Boolean(PG_URL);

export type TestDb = { pool: Pool; name: string; q: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>; one: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T>; drop: () => Promise<void> };

export async function createTestDb(connections = 60): Promise<TestDb> {
  const admin = new Pool({ connectionString: PG_URL, max: 2 });
  const name = `yq_${process.pid}_${randomBytes(3).toString("hex")}`;
  await admin.query(`create database ${name}`);
  const u = new URL(PG_URL); u.pathname = `/${name}`;
  const pool = new Pool({ connectionString: u.toString(), max: connections });
  pool.on("error", () => { /* idle connections are killed on teardown */ });
  admin.on("error", () => {});
  // Roles are cluster-wide, so test files that start together would race to create them: serialise just this step.
  const gate = await admin.connect();
  try { await gate.query("select pg_advisory_lock(727001)"); await pool.query(readFileSync(join(process.cwd(), "tests/db/supabase-stubs.sql"), "utf8")); }
  finally { await gate.query("select pg_advisory_unlock(727001)").catch(() => {}); gate.release(); }
  const dir = join(process.cwd(), "supabase/migrations");
  // PG_MAX_MIGRATION=021 applies only 001-021: proves the storefront, checkout and webhook do not depend on 022/023 (acquisition) tables.
  const max = process.env.PG_MAX_MIGRATION;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.includes("rollback") && (!max || x.slice(0, 3) <= max)).sort()) await pool.query(readFileSync(join(dir, f), "utf8"));
  // Mutation check (scripts/pg-test.sh --mutate): apply a deliberately broken function to prove these tests can fail.
  if (process.env.PG_TEST_MUTATION_SQL) await pool.query(readFileSync(process.env.PG_TEST_MUTATION_SQL, "utf8"));
  const q = async <T,>(sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows as T[];
  return {
    pool, name, q,
    one: async <T,>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0],
    drop: async () => { await pool.end(); await admin.query(`drop database if exists ${name} with (force)`); await admin.end(); },
  };
}

let n = 0;
export type SeedOpts = { inv?: number | null; lifecycle?: string; purchasable?: boolean; status?: string; preorder?: boolean; sku?: string };
/** A product with one variant. Unique handle per call so tests share one database without interfering. */
export async function seedVariant(db: TestDb, label: string, o: SeedOpts = {}): Promise<string> {
  const handle = `${label}-${++n}-${randomBytes(2).toString("hex")}`;
  const p = await db.one<{ id: string }>("insert into products (handle, title, lifecycle, purchasable, status, preorder_enabled) values ($1,$2,$3,$4,$5,$6) returning id",
    [handle, label, o.lifecycle ?? "live", o.purchasable ?? true, o.status ?? "active", o.preorder ?? false]);
  const inv = o.inv === undefined ? 5 : o.inv;
  const v = await db.one<{ id: string }>("insert into product_variants (product_id, title, price_amount, inventory_quantity, available, sku) values ($1,'Default',24.99,$2,$3,$4) returning id", [p.id, inv, inv === null ? true : inv > 0, o.sku ?? null]);
  return v.id;
}

export const reserve = async (db: TestDb, ref: string, items: { variant_id: string; quantity: unknown }[], ttl = 30) =>
  (await db.one<{ r: { ok: boolean; shortfalls?: { reason: string; available: number }[]; error?: string } }>("select reserve_stock($1, $2::jsonb, $3) as r", [ref, JSON.stringify(items), ttl])).r;

export const stock = async (db: TestDb, v: string) => (await db.one<{ inventory_quantity: number | null }>("select inventory_quantity from product_variants where id = $1", [v])).inventory_quantity;
export const heldUnits = async (db: TestDb, v: string) => Number((await db.one<{ n: string }>("select coalesce(sum(quantity),0)::text n from stock_reservations where variant_id=$1 and status='held' and expires_at > now()", [v])).n);

/** A checkout hold row shaped like src/lib/stock-hold.ts writes it. */
export async function makeHold(db: TestDb, ref: string, lines: { variantId: string; quantity: number; unitPence?: number; name?: string }[], extra: Record<string, unknown> = {}, bundles: unknown[] = []) {
  const subtotal = lines.reduce((s, l) => s + (l.unitPence ?? 2499) * l.quantity, 0);
  await db.q("insert into checkout_holds (ref, cart, total_pence, expires_at) values ($1,$2::jsonb,$3, now() + interval '30 minutes')",
    [ref, JSON.stringify({ lines: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, name: l.name ?? "Item", unitPence: l.unitPence ?? 2499 })), bundles, ...extra }), subtotal]);
  return subtotal;
}
export const commit = async (db: TestDb, ref: string, session: string, d: Record<string, unknown>) =>
  (await db.one<{ r: Record<string, unknown> }>("select commit_checkout($1,$2,$3::jsonb) as r", [ref, session, JSON.stringify(d)])).r;
