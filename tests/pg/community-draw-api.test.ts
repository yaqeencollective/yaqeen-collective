import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";

let signedIn = true; let testDb: TestDb;
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: async () => (signedIn ? { ok: true, userId: "00000000-0000-0000-0000-000000000001", db: pgAdapter(testDb) } : { ok: false, status: 401, error: "Sign in required." }) }));

/** The Community Draw admin API against real PostgreSQL: entry handling, duplicate prevention, community matching, WhatsApp verification, the conditional closing date and the two-prize draw. */
describe.skipIf(!hasPg)("Community Draw API (PostgreSQL)", () => {
  let route: typeof import("../../src/app/api/admin/community-draw/route");
  beforeAll(async () => { testDb = await createTestDb(5); route = await import("../../src/app/api/admin/community-draw/route"); }, 120_000);
  afterAll(async () => { await testDb?.drop(); });
  beforeEach(() => { signedIn = true; });
  const post = async (body: Record<string, unknown>) => { const r = await route.POST(new Request("http://x/api/admin/community-draw", { method: "POST", body: JSON.stringify(body) })); return { status: r.status, body: (await r.json()) as Record<string, any> }; };
  const get = async () => { const r = await route.GET(new Request("http://x/api/admin/community-draw")); return { status: r.status, body: (await r.json()) as Record<string, any> }; };
  const sub = (email: string, status = "subscribed") => testDb.q("insert into subscribers (email,status,consent_text) values ($1,$2,'test')", [email, status]);
  const ref = async (handle: string) => (await testDb.one<{ id: string }>("select id from giveaway_entries where ig_key=$1 and draw_status <> 'duplicate'", [handle])).id;
  const confirmed = async (handle: string, email: string) => {
    await sub(email); const a = await post({ action: "entry_add", handle, email, enteredAt: "2026-01-10T12:00:00Z" }); expect(a.body.status).toBe("pending"); const id = await ref(handle);
    expect((await post({ action: "entry_whatsapp", id, verified: true, note: "checked" })).status).toBe(200); expect((await post({ action: "entry_confirm", id })).status).toBe(200); return id;
  };

  it("needs an admin for every request and leaks nothing to anyone else", async () => {
    signedIn = false; expect((await get()).status).toBe(401); const r = await post({ action: "create" }); expect(r.status).toBe(401); expect(JSON.stringify(r.body)).not.toMatch(/@/);
  });
  it("creates the Community Draw as a draft with two prizes, admin entry and the conditional closing rule", async () => {
    expect((await get()).body.exists).toBe(false); expect((await post({ action: "create" })).status).toBe(200); expect((await post({ action: "create" })).status).toBe(409);
    const g = (await get()).body.giveaway; expect(g).toMatchObject({ key: "community-draw-1", status: "draft", entry_mode: "admin", prize_confirmed: false });
    expect((await get()).body.close.state).toBe("awaiting");
  });
  it("records an entry, matches the email to the community list ignoring dots, +tags and case, and starts it as pending", async () => {
    await sub("aisha.k@gmail.com"); const r = await post({ action: "entry_add", handle: "@Aisha_K", email: "Aishak+yq@Gmail.com" });
    expect(r.body).toMatchObject({ ok: true, status: "pending", communityMatch: true }); expect(r.body.reference).toMatch(/^YQ-/);
    const row = await testDb.one<Record<string, any>>("select * from giveaway_entries where reference=$1", [r.body.reference]);
    expect(row).toMatchObject({ ig_key: "aisha_k", email_key: "aishak@gmail.com", draw_status: "pending", route: "instagram", community_match: true, whatsapp_verified: false, status: "pending" });
  });
  it("records the same person again as a duplicate: same email, or same username, in any spelling", async () => {
    const a = await post({ action: "entry_add", handle: "someone_else", email: "AISHA.K@googlemail.com" }); expect(a.body).toMatchObject({ status: "duplicate", duplicateReason: "email" }); expect(a.body.duplicateOf).toMatch(/^YQ-/);
    const b = await post({ action: "entry_add", handle: "https://instagram.com/AISHA_K", email: "other@example.com" }); expect(b.body.status).toBe("duplicate");
    const c = (await get()).body; expect(c.counts).toMatchObject({ total: 3, pending: 1, duplicate: 2 });
    expect((await post({ action: "entry_confirm", id: c.entries.find((e: any) => e.draw_status === "duplicate").id })).status).toBe(409);
  });
  it("marks incomplete entries as missing information and lets the admin complete them", async () => {
    const a = await post({ action: "entry_add", handle: "only_handle" }); expect(a.body.status).toBe("missing_info"); const id = await ref("only_handle");
    expect((await post({ action: "entry_confirm", id })).body.blockers).toEqual(expect.arrayContaining(["Add the email address."]));
    expect((await post({ action: "entry_add", email: "only.email@example.com" })).body.status).toBe("missing_info");
    expect((await post({ action: "entry_update", id, email: "AISHA.K@gmail.com" })).status).toBe(409);   // would duplicate Aisha
    await sub("complete@example.com"); expect((await post({ action: "entry_update", id, email: "Complete@Example.com" })).status).toBe(200);
    expect(await testDb.one("select draw_status, community_match from giveaway_entries where id=$1", [id])).toMatchObject({ draw_status: "pending", community_match: true });
  });
  it("rejects nonsense input and empty entries", async () => {
    expect((await post({ action: "entry_add" })).status).toBe(400); expect((await post({ action: "entry_add", handle: "bad name!", email: "a@b.co" })).status).toBe(400); expect((await post({ action: "entry_add", handle: "ok", email: "nope" })).status).toBe(400);
  });
  it("reports whether the email is on the community list and confirmed, as information only", async () => {
    await sub("pend@example.com", "pending"); await sub("unsub@example.com", "unsubscribed");
    const a = await post({ action: "entry_add", handle: "pendy", email: "pend@example.com" }); expect(a.body).toMatchObject({ status: "pending", communityMatch: true, communityStatus: "pending" });
    const b = await post({ action: "entry_add", handle: "gone", email: "unsub@example.com" }); expect(b.body).toMatchObject({ communityMatch: true, communityStatus: "unsubscribed" });
    const c = await post({ action: "entry_check", handle: "fresh", email: "FRESH.person@Example.com" }); expect(c.body).toMatchObject({ ok: true, duplicate: null, community: { onList: false, status: null }, missing: [] });
    const d = await post({ action: "entry_check", handle: "PENDY", email: "someone.else@example.com" }); expect(d.body.duplicate).toMatchObject({ reason: "username" }); const e = await post({ action: "entry_check", email: "Pend@Example.com" }); expect(e.body).toMatchObject({ duplicate: { reason: "email" }, missing: ["Instagram username"] });
    expect(await testDb.one("select count(*)::int n from giveaway_entries where ig_key='fresh'")).toMatchObject({ n: 0 });   // checking never saves
  });
  it("one tap: ticking the WhatsApp box confirms a complete entry, whether or not the email is on the list; unticking returns it to pending", async () => {
    await post({ action: "entry_add", handle: "newcomer", email: "newcomer@example.com" }); const id = await ref("newcomer");
    expect((await testDb.one<{ community_match: boolean }>("select community_match from giveaway_entries where id=$1", [id])).community_match).toBe(false);
    expect((await post({ action: "entry_confirm", id })).body.blockers).toEqual(["Tick the box once you have checked they follow the WhatsApp Channel."]);
    expect((await post({ action: "entry_whatsapp", id, verified: true, note: "checked" })).status).toBe(200);
    expect(await testDb.one("select draw_status, status, whatsapp_verified, confirmed_at is not null as c from giveaway_entries where id=$1", [id])).toMatchObject({ draw_status: "confirmed", status: "valid", whatsapp_verified: true, c: true });
    await post({ action: "entry_whatsapp", id, verified: false }); expect((await testDb.one<{ draw_status: string }>("select draw_status from giveaway_entries where id=$1", [id])).draw_status).toBe("pending");
    await post({ action: "entry_whatsapp", id, verified: true });   // back to confirmed for the draw tests below
  });
  it("ticking the box on an incomplete entry verifies but does not confirm it", async () => {
    await post({ action: "entry_add", handle: "noemail" }); const id = await ref("noemail"); await post({ action: "entry_whatsapp", id, verified: true });
    expect(await testDb.one("select draw_status, whatsapp_verified from giveaway_entries where id=$1", [id])).toMatchObject({ draw_status: "missing_info", whatsapp_verified: true });
    await post({ action: "entry_update", id, email: "noemail@example.com" }); expect((await post({ action: "entry_confirm", id })).status).toBe(200);
  });
  it("cannot be drawn until approved, and approval needs the prizes confirmed", async () => {
    expect((await post({ action: "draw" })).status).toBe(409); let r = await post({ action: "approve" }); expect(r.status).toBe(409); expect(r.body.blockers).toEqual(["Confirm the prize is available."]);
    await post({ action: "prize_confirm", confirmed: true }); expect((await post({ action: "approve" })).status).toBe(200); expect((await get()).body.giveaway.status).toBe("approved");
  });
  it("will not draw while entries are open, nor before the follower count settles a passed first deadline", async () => {
    expect((await post({ action: "draw" })).body.error).toMatch(/not closed/i);
    await testDb.q("update giveaways set close_rule = jsonb_set(jsonb_set(close_rule,'{primaryClose}','\"2026-01-17T21:00:00Z\"'),'{fallbackClose}','\"2026-01-24T21:00:00Z\"') where key='community-draw-1'");
    const r = await post({ action: "draw" }); expect(r.status).toBe(409); expect(r.body.error).toMatch(/follower count/i);
  });
  it("records the follower count and applies the conditional closing date", async () => {
    expect((await post({ action: "followers_record", followers: -3 })).status).toBe(400); expect((await post({ action: "followers_record", followers: 50, asAt: "2999-01-01T00:00:00Z" })).status).toBe(400);
    expect((await post({ action: "followers_record", followers: 87, asAt: "2026-01-17T20:00:00Z", note: "short of 100" })).status).toBe(200);
    expect((await get()).body.close).toMatchObject({ state: "extended", closesAt: "2026-01-24T21:00:00Z", reached: false });
    expect((await testDb.one<{ followers: number }>("select (value->>'whatsappFollowers')::int followers from site_content where key='config.community'")).followers).toBe(87);
    expect((await post({ action: "followers_record", followers: 120, asAt: "2026-01-17T20:30:00Z" })).status).toBe(200);
    expect((await get()).body.close).toMatchObject({ state: "condition_met", closesAt: "2026-01-17T21:00:00Z", reached: true });
    expect((await testDb.one<{ closes_at: string }>("select closes_at::text from giveaways where key='community-draw-1'")).closes_at).toMatch(/^2026-01-17 21:00:00/);
  });
  it("refuses a late entry once entries have closed", async () => {
    expect((await post({ action: "entry_add", handle: "latecomer", email: "late@example.com" })).status).toBe(409);
    expect((await post({ action: "entry_add", handle: "backdated", email: "back@example.com", enteredAt: "2026-01-10T12:00:00Z" })).status).toBe(200);
  });
  it("draws two different confirmed entrants, one per prize, once only", async () => {
    const confirmedBefore = Number((await testDb.one<{ n: string }>("select count(*)::text n from giveaway_entries where draw_status='confirmed'")).n);
    await confirmed("zayd", "zayd@example.com"); await confirmed("maryam", "maryam@example.com"); await confirmed("yusuf", "yusuf@example.com");
    const d = await post({ action: "draw" }); expect(d.status).toBe(200); expect(d.body.eligible).toBe(confirmedBefore + 3);
    const rows = await testDb.q<{ prize_key: string; winner_entry_id: string; eligible_count: number }>("select prize_key, winner_entry_id, eligible_count from giveaway_draws where giveaway_id=(select id from giveaways where key='community-draw-1') order by prize_key");
    expect(rows.map((r) => r.prize_key)).toEqual(["kufi", "shemagh"]); expect(new Set(rows.map((r) => r.winner_entry_id)).size).toBe(2);
    const won = await testDb.q<{ draw_status: string }>("select draw_status from giveaway_entries where id = any($1)", [rows.map((r) => r.winner_entry_id)]); expect(won.every((w) => w.draw_status === "confirmed")).toBe(true);
    expect((await get()).body.giveaway.status).toBe("drawn"); const again = await post({ action: "draw" }); expect(again.status).toBe(409);
    expect((await post({ action: "entry_unconfirm", id: rows[0].winner_entry_id })).status).toBe(409);   // locked after the draw
    expect((await post({ action: "draw_update", prize: "shemagh", notified: true, fulfilment: "contacted" })).status).toBe(200);
  });
  it("leaves the original giveaway tools alone: the old draw and Instagram-entry actions refuse this giveaway", async () => {
    const { POST: legacy } = await import("../../src/app/api/admin/community/route"); const id = (await get()).body.giveaway.id;
    for (const action of ["draw", "ig_entry"]) { const r = await legacy(new Request("http://x/api/admin/community", { method: "POST", body: JSON.stringify({ action, id, handle: "x" }) })); expect(r.status).toBe(409); }
  });
  it("keeps personal details out of the audit log", async () => {
    const rows = await testDb.q<{ detail: unknown; action: string }>("select action, detail from audit_log where action like 'community_draw.%'");
    expect(rows.length).toBeGreaterThan(5); expect(JSON.stringify(rows)).not.toMatch(/@|aisha|zayd|maryam|yusuf/i);
  });
});
