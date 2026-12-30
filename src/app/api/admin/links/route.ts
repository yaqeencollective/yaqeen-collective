import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { DEFAULT_LINKS, parseLinks, type LinkStat } from "@/lib/links";

const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
type Ev = { kind: string; source: string | null; campaign: string | null; created_at: string };
const isTest = (s: string | null) => s === "test" || s === "internal-test";

/** Growth Hub > Links. Settings are config.links; clicks are anonymous counters per destination and traffic source (taps, not sign-ups or sales). Internal test events are excluded. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const { data: row } = await db.from("site_content").select("value").eq("key", "config.links").maybeSingle();
    const cfg = parseLinks(row?.value ?? null);
    const { data: ev } = await db.from("community_events").select("kind,source,campaign,created_at").in("kind", ["link_click", "links_view"]).gte("created_at", day(90)).limit(100000);
    const E = ((ev ?? []) as Ev[]).filter((e) => !isTest(e.source));
    const stat = (id: string): LinkStat => { const m = E.filter((e) => e.kind === "link_click" && e.campaign === id); const by: Record<string, number> = {}; for (const e of m) { const k = e.source || "direct"; by[k] = (by[k] ?? 0) + 1; } return { clicks: m.length, last7: m.filter((e) => e.created_at >= day(7)).length, last30: m.filter((e) => e.created_at >= day(30)).length, bySource: by }; };
    const views = E.filter((e) => e.kind === "links_view"); const viewsBySource: Record<string, number> = {}; for (const e of views) { const k = e.source || "direct"; viewsBySource[k] = (viewsBySource[k] ?? 0) + 1; }
    return NextResponse.json({ config: cfg, defaults: DEFAULT_LINKS, stats: Object.fromEntries(cfg.links.map((l) => [l.id, stat(l.id)])), views: { total: views.length, last7: views.filter((e) => e.created_at >= day(7)).length, bySource: viewsBySource }, window: "Last 90 days", note: "Taps are counted when someone opens a link from this page. A tap is not a follower, a sign-up or a sale." });
  });
}
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { config?: unknown } | null; if (!b?.config) return bad("Invalid request.");
    const raw = (b.config as { links?: unknown[] }).links; const cfg = parseLinks(b.config);
    if (Array.isArray(raw) && raw.length > 0 && cfg.links.length < Math.min(raw.length, 12)) return bad("Some links were not valid. Each needs a short id, a label, and an address that is a path on this site or an https link.");
    if (!cfg.links.some((l) => !l.hidden)) return bad("Keep at least one link visible.");
    const { error } = await db.from("site_content").upsert({ key: "config.links", value: cfg, updated_at: new Date().toISOString() }, { onConflict: "key" }); if (error) return bad("Could not save.", 500);
    await audit(db, userId, "links.config", "links", { count: cfg.links.length, visible: cfg.links.filter((l) => !l.hidden).length }); revalidateTag("settings", "max");
    return NextResponse.json({ ok: true, config: cfg });
  });
}
