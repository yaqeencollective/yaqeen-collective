import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 041 on real PostgreSQL: duplicates are blocked by normalised keys, confirmed entries must be complete, each prize has one winner, personal data is admin-only, and the original giveaway tables still work. */
describe.skipIf(!hasPg)("Community Draw (PostgreSQL)", () => {
  let db: TestDb; let gid: string;
  beforeAll(async () => {
    db = await createTestDb(5);
    gid = (await db.one<{ id: string }>("insert into giveaways (key,name,entry_mode,prizes,close_rule) values ('cd-test','Community Draw test','admin','[{\"key\":\"shemagh\"},{\"key\":\"kufi\"}]','{\"threshold\":100}') returning id")).id;
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  let n = 0;
  const entry = (o: Record<string, unknown> = {}) => {
    n++; const r = { reference: `YQ-TEST${String(n).padStart(3, "0")}`, email: `p${n}@x.co`, email_key: `p${n}@x.co`, ig_key: `p${n}`, ig_handle: `p${n}`, draw_status: "pending", ...o } as Record<string, unknown>;
    const cols = ["giveaway_id", ...Object.keys(r)]; return db.q(`insert into giveaway_entries (${cols.join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")}) returning id`, [gid, ...Object.values(r)]);
  };

  it("blocks a second entry with the same normalised email or the same Instagram username", async () => {
    await entry({ email_key: "aishakhan@gmail.com", ig_key: "aisha", email: "aishakhan@gmail.com", ig_handle: "aisha" });
    await expect(entry({ email_key: "aishakhan@gmail.com", ig_key: "other" })).rejects.toThrow(/giveaway_entries_email_key_uq/);
    await expect(entry({ email_key: "different@gmail.com", ig_key: "aisha" })).rejects.toThrow(/giveaway_entries_ig_key_uq/);
  });
  it("still records the repeat when it is flagged as a duplicate, which is how the admin sees it", async () => {
    await entry({ email_key: "aishakhan@gmail.com", ig_key: "aisha", draw_status: "duplicate", duplicate_of: "YQ-TEST001", email: "dup1@duplicate.invalid" });
    await entry({ email_key: "aishakhan@gmail.com", ig_key: "aisha", draw_status: "duplicate", duplicate_of: "YQ-TEST001", email: "dup2@duplicate.invalid" });
    expect(Number((await db.one<{ n: string }>("select count(*)::text n from giveaway_entries where giveaway_id=$1 and draw_status='duplicate'", [gid])).n)).toBe(2);
  });
  it("allows entries missing one detail (null keys do not collide)", async () => {
    await entry({ email_key: null, ig_key: "onlyhandle1", draw_status: "missing_info", email: "m1@missing.invalid" });
    await entry({ email_key: null, ig_key: "onlyhandle2", draw_status: "missing_info", email: "m2@missing.invalid" });
    await entry({ email_key: "onlyemail1@x.co", ig_key: null, ig_handle: null, draw_status: "missing_info" }); await entry({ email_key: "onlyemail2@x.co", ig_key: null, ig_handle: null, draw_status: "missing_info" });
  });
  it("refuses to store a confirmed entry that is incomplete or not WhatsApp-verified, but does not need the email list", async () => {
    await expect(entry({ draw_status: "confirmed" })).rejects.toThrow(/confirmed_complete/);
    await expect(entry({ draw_status: "confirmed", community_match: true })).rejects.toThrow(/confirmed_complete/);
    await expect(entry({ draw_status: "confirmed", whatsapp_verified: true, ig_key: null })).rejects.toThrow(/confirmed_complete/);
    await expect(entry({ draw_status: "confirmed", whatsapp_verified: true, email_key: null })).rejects.toThrow(/confirmed_complete/);
    await entry({ draw_status: "confirmed", whatsapp_verified: true, community_match: false });   // marketing consent is separate from eligibility
  });
  it("rejects unknown statuses", async () => { await expect(entry({ draw_status: "winner" })).rejects.toThrow(/draw_status_check/); });
  it("allows one winner per prize and no more", async () => {
    const [a, b] = [await entry({ draw_status: "confirmed", whatsapp_verified: true }), await entry({ draw_status: "confirmed", whatsapp_verified: true })];
    const ins = (e: string, p: string) => db.q("insert into giveaway_draws (giveaway_id,eligible_count,winner_entry_id,prize_key,randomness) values ($1,2,$2,$3,'test')", [gid, e, p]);
    await ins((a[0] as { id: string }).id, "shemagh"); await ins((b[0] as { id: string }).id, "kufi");
    await expect(ins((b[0] as { id: string }).id, "shemagh")).rejects.toThrow(/giveaway_draws_prize_uq/);
  });
  it("keeps the original single-winner giveaways working: no prize key, web entries, old statuses", async () => {
    const old = (await db.one<{ id: string }>("insert into giveaways (key,name) values ('legacy','Legacy giveaway') returning id")).id;
    const e = await db.one<{ id: string; draw_status: string; email_key: string | null }>("insert into giveaway_entries (giveaway_id,reference,email,route,status) values ($1,'YQ-LEGACY01','legacy@x.co','web','valid') returning id,draw_status,email_key", [old]);
    expect(e.draw_status).toBe("pending"); expect(e.email_key).toBeNull();
    await db.q("insert into giveaway_draws (giveaway_id,eligible_count,winner_entry_id,randomness) values ($1,1,$2,'legacy')", [old, e.id]);
    await db.q("insert into giveaway_draws (giveaway_id,eligible_count,winner_entry_id,randomness) values ($1,1,$2,'legacy-2')", [old, e.id]);   // no prize key: not constrained by the new index
    expect((await db.one<{ entry_mode: string }>("select entry_mode from giveaways where key='legacy'")).entry_mode).toBe("web");
  });
  it("records follower counts and is admin-only for entries, draws and counts", async () => {
    await db.q("insert into community_follower_counts (followers, as_at, note) values (87, now(), 'checked')");
    await expect(db.q("insert into community_follower_counts (followers) values (-1)")).rejects.toThrow();
    const c = await db.pool.connect();
    try {
      for (const role of ["anon", "authenticated"]) for (const table of ["giveaway_entries", "giveaway_draws", "community_follower_counts", "giveaways"]) {
        await c.query("begin"); await c.query(`set local role ${role}`);
        const sel = await c.query(`select * from ${table}`).then((r) => r.rows.length, () => -1);
        expect(sel <= 0, `${role} must not read ${table}`).toBe(true);
        await c.query("rollback");
      }
    } finally { c.release(); }
  });
});
