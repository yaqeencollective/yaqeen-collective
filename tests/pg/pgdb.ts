/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { types as pgTypes } from "pg";
import type { TestDb } from "./helpers";

// supabase-js hands back a date column as "YYYY-MM-DD", not a Date; mirror that so keys and comparisons behave the same.
pgTypes.setTypeParser(1082, (v: string) => v);

/**
 * A minimal supabase-js-shaped adapter over a real pg pool, enough for the AI layer's calls (select / insert / update with eq filters,
 * count+head, single / maybeSingle, order, limit, gt). Test-only. Errors come back as { error } like supabase-js, never thrown.
 */
export function pgAdapter(db: TestDb) {
  const from = (table: string) => {
    let op: "select" | "insert" | "update" = "select";
    let cols = "*"; let head = false; let count = false; let ret = false;
    let row: Record<string, unknown> = {}; let rows: Record<string, unknown>[] | null = null;
    const where: [string, string, unknown][] = [];
    let orderBy = ""; let lim = ""; let conflict = "";
    const q: any = {
      select(c = "*", o?: { count?: string; head?: boolean }) { if (op === "select") cols = c; else { ret = true; cols = c; } head = !!o?.head; count = !!o?.count; return q; },
      insert(r: Record<string, unknown> | Record<string, unknown>[]) { op = "insert"; if (Array.isArray(r)) { rows = r; row = r[0] ?? {}; } else row = r; return q; },
      neq(c: string, v: unknown) { where.push([c, "<>", v]); return q; },
      gte(c: string, v: unknown) { where.push([c, ">=", v]); return q; },
      not(c: string, o: string, v: unknown) { if (o === "is" && v === null) where.push([`${c} is not null and 1`, "=", 1]); else where.push([c, "<>", v]); return q; },
      // PostgREST `or("a.is.null,b.not.like.x*")`: only the forms the app uses (is.null, not.like, like, eq) are supported.
      or(expr: string) {
        const parts = expr.split(",").map((p) => { const m = /^([a-z_]+)\.(is\.null|not\.like|like|eq)\.?(.*)$/.exec(p); if (!m) throw new Error(`unsupported or(): ${p}`); const [, c, o, v] = m; const lit = `'${v.replace(/'/g, "''").replace(/\*/g, "%")}'`; return o === "is.null" ? `${c} is null` : o === "not.like" ? `(${c} is null or ${c} not like ${lit})` : o === "like" ? `${c} like ${lit}` : `${c} = ${lit}`; });
        where.push([`(${parts.join(" or ")})`, "raw", null]); return q;
      },
      upsert(r: Record<string, unknown>, o?: { onConflict?: string }) { op = "insert"; row = r; conflict = o?.onConflict ?? ""; return q; },
      update(r: Record<string, unknown>) { op = "update"; row = r; return q; },
      eq(c: string, v: unknown) { where.push([c, "=", v]); return q; },
      gt(c: string, v: unknown) { where.push([c, ">", v]); return q; },
      lt(c: string, v: unknown) { where.push([c, "<", v]); return q; },
      lte(c: string, v: unknown) { where.push([c, "<=", v]); return q; },
      in(c: string, v: unknown[]) { where.push([c, "= any", v]); return q; },
      order(c: string, o?: { ascending?: boolean }) { orderBy = ` order by ${c} ${o?.ascending === false ? "desc" : "asc"}`; return q; },
      limit(n: number) { lim = ` limit ${n}`; return q; },
      range(from: number, to: number) { lim = ` limit ${to - from + 1} offset ${from}`; return q; },
      single() { return run(true, true); },
      maybeSingle() { return run(true, false); },
      then(res: (v: unknown) => void, rej: (e: unknown) => void) { return run(false, false).then(res, rej); },
    };
    async function run(one: boolean, must: boolean): Promise<{ data: any; error: any; count?: number }> {
      try {
        const params: unknown[] = [];
        const w = () => (where.length ? " where " + where.map(([c, o, v]) => { if (o === "raw") return c; params.push(v); return o === "= any" ? `${c} = any($${params.length})` : `${c} ${o} $${params.length}`; }).join(" and ") : "");
        let sql: string;
        const types = new Map(((await db.pool.query("select column_name, data_type from information_schema.columns where table_schema='public' and table_name=$1", [table])).rows as { column_name: string; data_type: string }[]).map((c) => [c.column_name, c.data_type]));
        // supabase-js sends JSON for json columns and arrays for array columns; mirror that for a node-pg client.
        const prep = (k: string, v: unknown) => (Array.isArray(v) && /json/.test(types.get(k) ?? "") ? JSON.stringify(v) : v);
        if (op === "insert") {
          const list = rows ?? [row]; const ks = Object.keys(list[0] ?? {});
          const tuples = list.map((r) => `(${ks.map((k) => { params.push(prep(k, r[k])); return `$${params.length}`; }).join(", ")})`);
          sql = `insert into ${table} (${ks.join(", ")}) values ${tuples.join(", ")}${conflict ? ` on conflict (${conflict}) do update set ${ks.filter((k) => k !== conflict).map((k) => `${k} = excluded.${k}`).join(", ")}` : ""}${ret ? ` returning ${cols}` : ""}`;
        } else if (op === "update") {
          const ks = Object.keys(row); ks.forEach((k) => params.push(prep(k, row[k])));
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
        // supabase-js returns timestamps as ISO strings, not Date objects.
        const iso = (row: Record<string, unknown> | undefined) => (row ? Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])) : row);
        if (one) { if (!r.rows[0] && must) return { data: null, error: { message: "no rows" } }; return { data: iso(r.rows[0]) ?? null, error: null }; }
        return { data: r.rows.map(iso), error: null };
      } catch (e) { return { data: null, error: { message: (e as Error).message, code: (e as { code?: string }).code } }; }
    }
    return q;
  };
  return { from } as never;
}
