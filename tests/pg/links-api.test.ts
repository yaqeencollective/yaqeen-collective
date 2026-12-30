import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";

let signedIn = true; let testDb: TestDb;
vi.mock("next/cache", () => ({ revalidateTag: () => {} }));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: async () => (signedIn ? { ok: true, userId: "00000000-0000-0000-0000-000000000001", db: pgAdapter(testDb) } : { ok: false, status: 401, error: "Sign in required." }) }));

/** Link-in-bio admin API on real PostgreSQL (migration 043): validated edits, per-destination and per-source counting, internal tests excluded, admin-only. */
describe.skipIf(!hasPg)("Links admin (PostgreSQL)", () => {
  let route: typeof import("../../src/app/api/admin/links/route");
  beforeAll(async () => { testDb = await createTestDb(5); route = await import("../../src/app/api/admin/links/route"); }, 120_000);
  afterAll(async () => { await testDb?.drop(); });
  const get = async () => { const r = await route.GET(new Request("http://x/api/admin/links")); return { status: r.status, body: (await r.json()) as Record<string, any> }; };
  const put = async (config: unknown) => { const r = await route.PUT(new Request("http://x/api/admin/links", { method: "PUT", body: JSON.stringify({ config }) })); return { status: r.status, body: (await r.json()) as Record<string, any> }; };

  it("needs an admin", async () => { signedIn = false; expect((await get()).status).toBe(401); expect((await put({ links: [] })).status).toBe(401); signedIn = true; });
  it("starts with the three launch links", async () => { const g = await get(); expect(g.body.config.links.map((l: any) => l.id)).toEqual(["giveaway", "community", "winter"]); });
  it("saves edits, reorder, featuring, hiding and a new link; refuses unsafe destinations", async () => {
    const links = [{ id: "winter", label: "The Winter Collection", sub: "", href: "/winter-drop", featured: false, hidden: false }, { id: "giveaway", label: "WhatsApp & Giveaway", sub: "100 followers. Two winners.", href: "/giveaway/community-draw-1", featured: true, hidden: false }, { id: "community", label: "Join the Community", sub: "x", href: "/community", featured: false, hidden: true }, { id: "shop", label: "Shop", sub: "", href: "https://yaqeencollective.com/shop", featured: false, hidden: false }];
    expect((await put({ links })).status).toBe(200); const g = (await get()).body.config.links; expect(g.map((l: any) => l.id)).toEqual(["winter", "giveaway", "community", "shop"]); expect(g[2].hidden).toBe(true);
    const bad = await put({ links: [{ id: "x", label: "X", href: "javascript:alert(1)" }, ...links] }); expect(bad.status).toBe(400);
    expect((await put({ links: links.map((l) => ({ ...l, hidden: true })) })).status).toBe(400);   // at least one visible
  });
  it("counts taps by destination and by traffic source, and page views by source, excluding our own tests", async () => {
    const ev = (kind: string, campaign: string, source: string) => testDb.q("insert into community_events (kind, campaign, source) values ($1,$2,$3)", [kind, campaign, source]);
    for (let i = 0; i < 5; i++) await ev("link_click", "giveaway", "instagram"); for (let i = 0; i < 3; i++) await ev("link_click", "giveaway", "tiktok"); await ev("link_click", "winter", "instagram");
    await ev("link_click", "giveaway", "internal-test"); await ev("link_click", "giveaway", "test"); await ev("links_view", "links", "instagram"); await ev("links_view", "links", "instagram"); await ev("links_view", "links", "test");
    await ev("whatsapp_channel_click", "giveaway", "instagram");   // another counter: never mixed in
    const s = (await get()).body; expect(s.stats.giveaway).toMatchObject({ clicks: 8, bySource: { instagram: 5, tiktok: 3 } }); expect(s.stats.winter.clicks).toBe(1); expect(s.stats.community.clicks).toBe(0);
    expect(s.views).toMatchObject({ total: 2, bySource: { instagram: 2 } }); expect(s.note).toMatch(/not a follower/);
  });
  it("migration 043 accepts the new event kinds and still rejects unknown ones", async () => { await testDb.q("insert into community_events (kind) values ('link_click')"); await expect(testDb.q("insert into community_events (kind) values ('link_follower')")).rejects.toThrow(/community_events_kind_check/); });
});
