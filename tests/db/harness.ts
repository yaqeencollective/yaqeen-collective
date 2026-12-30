/** Real-Postgres (PGlite, WASM) harness: applies migrations 001-007 to an in-memory database with minimal Supabase stubs. */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const STUBS = readFileSync(join(process.cwd(), "tests/db/supabase-stubs.sql"), "utf8");

export async function freshDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(STUBS);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.includes("rollback")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  return db;
}

export const one = async <T = Record<string, unknown>>(db: PGlite, sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
