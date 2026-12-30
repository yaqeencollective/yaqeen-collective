import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { parsePackage, planImport } from "../../src/lib/editorial-import";
import { commit, existingOf, loadRows, rowsToQueue } from "../../src/lib/editorial-store";

/** Migration 040 on real PostgreSQL: the import keeps revisions, sends changed religious text back to verification, and the tables are admin-only. */
describe.skipIf(!hasPg)("editorial import (PostgreSQL)", () => {
  let db: TestDb;
  const pkg = (translation: string, caption = "c") => JSON.stringify({ package: { id: "wk-test" }, items: [{ id: "tue-ig", date: "2027-01-05", time: "18:00", platform: "instagram", title: "Humility", caption, reference: "Qur'an 25:63", arabic: "وَعِبَادُ", translation, translator: "Sahih International", sources: ["https://quran.com/25/63"], claimTypes: ["translation"], tafsir: { work: "Ibn Kathir (Abridged)", url: "https://quran.com/25/63/tafsirs/en-tafisr-ibn-kathir" } }] });
  beforeAll(async () => { db = await createTestDb(5); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const run = async (text: string) => { const a = pgAdapter(db); const parsed = parsePackage(text); const rows = await loadRows(a); const plan = planImport(parsed, existingOf(rows), []); return { plan, res: await commit(a, "00000000-0000-0000-0000-000000000001", parsed, plan.rows, "hash") }; };

  it("imports new items, never approves them, and records revision 1", async () => {
    const { res } = await run(pkg("And the servants")); expect(res.added).toBe(1);
    const it = await db.one<Record<string, unknown>>("select * from editorial_items where item_id='tue-ig'");
    expect(it.approval).toBe("pending"); expect(it.verification).toBe("pending"); expect(it.revision).toBe(1);
    expect((await db.q("select * from editorial_item_revisions where item_id='tue-ig'"))).toHaveLength(1);
  });
  it("an unchanged re-import changes nothing; a caption-only change is revision 2 and needs re-approval; changed religious text returns to verification", async () => {
    expect((await run(pkg("And the servants"))).res.unchanged).toBe(1);
    await db.q("update editorial_items set verification='verified', creative='done', approval='approved' where item_id='tue-ig'");
    const cap = await run(pkg("And the servants", "new caption")); expect(cap.res.revised).toBe(1);
    let it = await db.one<Record<string, unknown>>("select * from editorial_items where item_id='tue-ig'"); expect(it.revision).toBe(2); expect(it.approval).toBe("pending"); expect(it.verification).toBe("verified");
    await db.q("update editorial_items set approval='approved' where item_id='tue-ig'");
    const rel = await run(pkg("And the slaves, reworded", "new caption")); expect(rel.res.backToVerification).toBe(1);
    it = await db.one<Record<string, unknown>>("select * from editorial_items where item_id='tue-ig'"); expect(it.revision).toBe(3); expect(it.verification).toBe("pending"); expect(it.approval).toBe("pending");
    expect((await db.q("select * from editorial_item_revisions where item_id='tue-ig' and religious_changed"))).toHaveLength(1);
  });
  it("maps to the queue without losing the religious record, and shows draft until approval, verification and artwork are all done", async () => {
    const q = rowsToQueue(await loadRows(pgAdapter(db))); const i = q.items[0];
    expect(i.refs[0].arabic).toBe("وَعِبَادُ"); expect(i.refs[0].tafsir?.work).toMatch(/Ibn Kathir/); expect(i.refs[0].verified).toBe(false); expect(q.statuses[0].status).toBe("draft");
  });
  it("is admin-only: an anonymous or ordinary signed-in user sees nothing and cannot write", async () => {
    const c = await db.pool.connect();
    try {
      for (const role of ["anon", "authenticated"]) {
        await c.query("begin"); await c.query(`set local role ${role}`);
        const sel = await c.query("select * from editorial_items").then((r) => r.rows.length, () => -1);
        expect(sel <= 0).toBe(true);
        const ins = await c.query("insert into editorial_items (item_id, payload, religious_hash, content_hash) values ('x','{}','a','b')").then(() => "ok", () => "denied"); expect(ins).toBe("denied");
        await c.query("rollback");
      }
    } finally { c.release(); }
  });
});
