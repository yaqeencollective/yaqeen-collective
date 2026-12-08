/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import type { TestDb } from "./helpers";

/**
 * A minimal supabase-js-shaped adapter over a real pg pool, enough for the AI layer's calls (select / insert / update with eq filters,
 * count+head, single / maybeSingle, order, limit, gt). Test-only. Errors come back as { error } like supabase-js, never thrown.
 */
export function pgAdapter(db: TestDb) {
  const from = (table: string) => {
    let op: "select" | "insert" | "update" = "select";
    let cols = "*"; let head = false; let count = false; let ret = false;
    let row: Record<string, unknown> = {};
    const where: [string, string, unknown][] = [];
    let orderBy = ""; let lim = "";
    const q: any = {
      select(c = "*", o?: { count?: string; head?: boolean }) { if (op === "select") cols = c; else { ret = true; cols = c; } head = !!o?.head; count = !!o?.count; return q; },
      insert(r: Record<string, unknown>) { op = "insert"; row = r; return q; },
      update(r: Record<string, unknown>) { op = "update"; row = r; return q; },
      eq(c: string, v: unknown) { where.push([c, "=", v]); return q; },
      gt(c: string, v: unknown) { where.push([c, ">", v]); return q; },
      lt(c: string, v: unknown) { where.push([c, "<", v]); return q; },
      lte(c: string, v: unknown) { where.push([c, "<=", v]); return q; },
      in(c: string, v: unknown[]) { where.push([c, "= any", v]); return q; },
      order(c: string, o?: { ascending?: boolean }) { orderBy = ` order by ${c} ${o?.ascending === false ? "desc" : "asc"}`; return q; },
      limit(n: number) { lim = ` limit ${n}`; return q; },
      single() { return run(true, true); },
      maybeSingle() { return run(true, false); },
      then(res: (v: unknown) => void, rej: (e: unknown) => void) { return run(false, false).then(res, rej); },
    };
    async function run(one: boolean, must: boolean): Promise<{ data: any; error: any; count?: number }> {
      try {
        const params: unknown[] = [];
        const w = () => (where.length ? " where " + where.map(([c, o, v]) => { params.push(v); return o === "= any" ? `${c} = any($${params.length})` : `${c} ${o} $${params.length}`; }).join(" and ") : "");
        let sql: string;
        if (op === "insert") {
          const ks = Object.keys(row); ks.forEach((k) => params.push(row[k]));
          sql = `insert into ${table} (${ks.join(", ")}) values (${ks.map((_, i) => `$${i + 1}`).join(", ")})${ret ? ` returning ${cols}` : ""}`;
        } else if (op === "update") {
          const ks = Object.keys(row); ks.forEach((k) => params.push(row[k]));
          const set = ks.map((k, i) => `${k} = $${i + 1}`).join(", ");
          sql = `update ${table} set ${set}${w()}${ret ? ` returning ${cols}` : ""}`;
        } else if (head) {
          sql = `select count(*)::int as n from ${table}${w()}`;
          const r = await db.pool.query(sql, params);
          return { data: null, error: null, count: r.rows[0].n };
        } else {
          sql = `select ${cols} from ${table}${w()}${orderBy}${lim}`;
        }
        const r = await db.pool.query(sql, params);
        if (one) { if (!r.rows[0] && must) return { data: null, error: { message: "no rows" } }; return { data: r.rows[0] ?? null, error: null }; }
        return { data: r.rows, error: null };
      } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
    }
    return q;
  };
  return { from } as never;
}
