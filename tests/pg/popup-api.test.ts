import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";

let signedIn = true; let testDb: TestDb;
vi.mock("next/cache", () => ({ revalidateTag: () => {} }));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: async () => (signedIn ? { ok: true, userId: "00000000-0000-0000-0000-000000000001", db: pgAdapter(testDb) } : { ok: false, status: 401, error: "Sign in required." }) }));

/** The welcome pop-up admin API on real PostgreSQL (migration 042): settings are validated, going live is gated, and the counters keep impressions, dismissals, link clicks and entries apart. */
describe.skipIf(!hasPg)("Pop-up admin (PostgreSQL)", () => {
  let route: typeof import("../../src/app/api/admin/popup/route");
  beforeAll(async () => { testDb = await createTestDb(5); route = await import("../../src/app/api/admin/popup/route"); }, 120_000);
  afterAll(async () => { await testDb?.drop(); });
  const get = async () => { const r = await route.GET(new Request("http://x/api/admin/popup")); return { status: r.status, body: (await r.json()) as Record<string, any> }; };
  const put = async (config: Record<string, unknown>) => { const r = await route.PUT(new Request("http://x/api/admin/popup", { method: "PUT", body: JSON.stringify({ config }) })); return { status: r.status, body: (await r.json()) as Record<string, any> }; };

  it("needs an admin", async () => { signedIn = false; expect((await get()).status).toBe(401); expect((await put({ status: "live" })).status).toBe(401); signedIn = true; });
  it("starts as a hidden draft with the agreed copy", async () => {
    const g = await get(); expect(g.status).toBe(200); expect(g.body.config).toMatchObject({ status: "draft", headline: "100 followers.\nTwo winners.", delaySeconds: 5, dismissDays: 7 });
    expect(g.body.channelSet).toBe(false); expect(g.body.followers).toMatchObject({ count: null, reached: false });
  });
  it("will not go live without the Channel link, or before the giveaway prizes are confirmed", async () => {
    let r = await put({ status: "live" }); expect(r.status).toBe(409); expect(r.body.error).toMatch(/Channel link/);
    await testDb.q("insert into site_content (key,value) values ('config.community', $1::jsonb)", [JSON.stringify({ whatsappChannelUrl: "https://whatsapp.com/channel/0029VaAbCdEfGhIj", whatsappFollowers: 64, whatsappFollowersAt: "2027-01-05" })]);
    r = await put({ status: "live" }); expect(r.status).toBe(409); expect(r.body.error).toMatch(/Confirm the prizes/);
    await testDb.q("insert into giveaways (key,name,prize_confirmed,entry_mode) values ('community-draw-1','Community Draw',false,'admin')");
    expect((await put({ status: "live" })).status).toBe(409);
    await testDb.q("update giveaways set prize_confirmed=true where key='community-draw-1'");
    r = await put({ status: "live" }); expect(r.status).toBe(200); expect((await get()).body.config.status).toBe("live");
  });
  it("will not switch to the giveaway phase until the giveaway is approved", async () => {
    expect((await put({ status: "live", phase: "giveaway" })).status).toBe(409);
    await testDb.q("update giveaways set status='approved', approved_at=now() where key='community-draw-1'"); expect((await put({ status: "live", phase: "giveaway" })).status).toBe(200);
    await put({ status: "live", phase: "milestone" });
  });
  it("sanitises what is saved: bounded numbers, site-only links, trimmed text", async () => {
    const r = await put({ status: "paused", headline: "  Win it  ", delaySeconds: 9999, detailsHref: "https://evil.example" });
    expect(r.status).toBe(200); expect(r.body.config).toMatchObject({ status: "paused", headline: "Win it", delaySeconds: 5, detailsHref: "/giveaway/community-draw-1" });
    await put({ status: "live" });
  });
  it("keeps impressions, dismissals, details taps, WhatsApp link clicks and entries separate, and never calls clicks followers", async () => {
    const ev = (kind: string, source: string | null, campaign = "first-giveaway") => testDb.q("insert into community_events (kind, source, campaign) values ($1,$2,$3)", [kind, source, campaign]);
    for (let i = 0; i < 10; i++) await ev("popup_impression", "instagram"); for (let i = 0; i < 6; i++) await ev("popup_dismiss", "instagram"); await ev("popup_details_click", "tiktok");
    for (let i = 0; i < 3; i++) await ev("whatsapp_channel_click", "popup"); await ev("whatsapp_channel_click", "instagram");        // not from the pop-up
    await ev("popup_impression", "internal-test"); await ev("popup_impression", "test"); await ev("whatsapp_channel_click", "internal-test");   // our own checks never count
    await ev("popup_impression", "direct", "other-campaign"); await ev("whatsapp_channel_click", "popup", "other-campaign");       // another campaign
    const gid = (await testDb.one<{ id: string }>("select id from giveaways where key='community-draw-1'")).id;
    for (const [i, st] of ["pending", "confirmed", "duplicate", "missing_info"].entries()) await testDb.q("insert into giveaway_entries (giveaway_id,reference,email,draw_status,email_key,ig_key,community_match,whatsapp_verified) values ($1,$2,$3,$4,$5,$6,$7,$7)", [gid, `YQ-POP${i}XXX`, `e${i}@x.co`, st, st === "missing_info" ? null : `e${i}@x.co`, st === "missing_info" ? null : `h${i}`, st === "confirmed"]);
    const s = (await get()).body.stats;
    expect(s.all).toMatchObject({ impressions: 10, dismissals: 6, detailsClicks: 1, whatsappLinkClicks: 3 }); expect(s.rates).toEqual({ dismissRate: 0.6, clickRate: 0.3, detailsRate: 0.1 });
    expect(s.giveawayEntries).toEqual({ total: 3, confirmed: 1 });   // the duplicate is not counted
    expect(JSON.stringify(s)).not.toMatch(/follower/i); expect((await get()).body.note).toMatch(/not followers/);
  });
  it("migration 042 accepts the pop-up event kinds and still rejects unknown ones", async () => {
    await testDb.q("insert into community_events (kind) values ('popup_dismiss')");
    await expect(testDb.q("insert into community_events (kind) values ('popup_follower')")).rejects.toThrow(/community_events_kind_check/);
    await testDb.q("insert into community_events (kind) values ('whatsapp_group_click')");
  });
  it("is admin-only data: the event table cannot be read by anonymous or ordinary users", async () => {
    const c = await testDb.pool.connect();
    try { for (const role of ["anon", "authenticated"]) { await c.query("begin"); await c.query(`set local role ${role}`); const n = await c.query("select * from community_events").then((r) => r.rows.length, () => -1); expect(n <= 0).toBe(true); await c.query("rollback"); } } finally { c.release(); }
  });
});
