import type { StripeDb } from "@/lib/stripe-events";
import type { TestDb } from "./helpers";

/** Minimal supabase-js-shaped adapter over a pg pool: rpc() with named arguments, and the two from() chains the handler uses. */
export function pgDb(db: TestDb): StripeDb {
  return {
    rpc: async (fn, args) => {
      try {
        const keys = Object.keys(args);
        const vals = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
        const r = await db.pool.query(`select ${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, vals);
        return { data: r.rows[0]?.r ?? null, error: null };
      } catch (e) { return { data: null, error: e }; }
    },
    from: (table: string) => ({
      update: (patch: Record<string, unknown>) => { const w: [string, unknown][] = []; const chain = { eq: (c: string, v: unknown) => { w.push([c, v]); return chain; }, then: (res: (v: unknown) => void) => { const ks = Object.keys(patch); db.pool.query(`update ${table} set ${ks.map((k, i) => `${k} = $${i + 1}`).join(", ")} where ${w.map(([c], i) => `${c} = $${ks.length + i + 1}`).join(" and ")}`, [...ks.map((k) => patch[k]), ...w.map(([, v]) => v)]).then(() => res({}), () => res({})); } }; return chain; },
      select: (cols: string) => ({ eq: (c: string, v: unknown) => {
        const rows = async () => (await db.pool.query(`select ${cols} from ${table} where ${c} = $1`, [v])).rows;
        return { single: async () => ({ data: (await rows())[0] ?? null }), maybeSingle: async () => ({ data: (await rows())[0] ?? null }), limit: async () => ({ data: await rows() }) };
      } }),
      insert: async (row: Record<string, unknown>) => {
        const ks = Object.keys(row);
        try { await db.pool.query(`insert into ${table} (${ks.join(", ")}) values (${ks.map((_, i) => `$${i + 1}`).join(", ")})`, ks.map((k) => row[k])); return { error: null }; } catch (e) { return { error: e }; }
      },
    }) as never,
  };
}

