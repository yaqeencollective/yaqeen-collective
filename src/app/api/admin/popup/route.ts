import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { DEFAULT_POPUP, POPUP_PRESETS, parsePopupConfig, popupRates, type PopupConfig, type PopupStats } from "@/lib/popup";
import { parseCommunityConfig } from "@/lib/community";

/** Sources used for our own checks. They are excluded from every figure. */
const isTestSource = (s: string | null) => s === "test" || s === "internal-test";

const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
type Ev = { kind: string; source: string | null; campaign: string | null; created_at: string };

/** Growth Hub > Pop-up. Settings are saved as config.popup; stats are anonymous counters kept separately: impressions, dismissals, "giveaway details" taps, WhatsApp link clicks and giveaway entries. A WhatsApp click is never a follower. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const [{ data: row }, { data: cm }] = await Promise.all([db.from("site_content").select("value").eq("key", "config.popup").maybeSingle(), db.from("site_content").select("value").eq("key", "config.community").maybeSingle()]);
    const cfg = parsePopupConfig(row?.value ?? {}); const comm = parseCommunityConfig(cm?.value ?? {}); const community = comm.ok ? comm.value : { whatsappChannelUrl: null, whatsappFollowers: null, whatsappFollowersAt: null };
    const { data: ev } = await db.from("community_events").select("kind,source,campaign,created_at").eq("campaign", cfg.campaign).limit(100000);
    const E = ((ev ?? []) as Ev[]).filter((e) => !isTestSource(e.source));   // internal test events never count towards performance
    const count = (pred: (e: Ev) => boolean, since?: string) => E.filter((e) => pred(e) && (!since || e.created_at >= since)).length;
    const stat = (since?: string): PopupStats => ({ impressions: count((e) => e.kind === "popup_impression", since), dismissals: count((e) => e.kind === "popup_dismiss", since), detailsClicks: count((e) => e.kind === "popup_details_click", since), whatsappLinkClicks: count((e) => e.kind === "whatsapp_channel_click" && e.source === "popup", since), entries: null });
    let gw: { status: string; prize_confirmed: boolean } | null = null; let entries: { total: number; confirmed: number } | null = null;
    if (cfg.giveawayKey) {
      const { data: g } = await db.from("giveaways").select("id,status,prize_confirmed").eq("key", cfg.giveawayKey).maybeSingle();
      if (g) { gw = g as { status: string; prize_confirmed: boolean }; const { data: en } = await db.from("giveaway_entries").select("draw_status").eq("giveaway_id", (g as { id: string }).id).limit(20000); const L = (en ?? []) as { draw_status: string }[]; entries = { total: L.filter((x) => x.draw_status !== "duplicate").length, confirmed: L.filter((x) => x.draw_status === "confirmed").length }; }
    }
    const all = stat(), d7 = stat(day(7)), d30 = stat(day(30));
    return NextResponse.json({
      config: cfg, defaults: DEFAULT_POPUP, presets: POPUP_PRESETS, channelSet: Boolean(community.whatsappChannelUrl),
      followers: { count: community.whatsappFollowers ?? null, at: community.whatsappFollowersAt ?? null, milestone: cfg.milestone, reached: community.whatsappFollowers != null && community.whatsappFollowers >= cfg.milestone },
      giveaway: gw ? { ...gw, entries } : null,
      stats: { all, last7: d7, last30: d30, rates: popupRates(all), giveawayEntries: entries },
      note: "Clicks are taps on the join link. The website cannot see who joins the Channel, so they are not followers: the follower count is the number you type in from the WhatsApp app.",
    });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { config?: unknown } | null; if (!b?.config) return bad("Invalid request.");
    const cfg: PopupConfig = parsePopupConfig(b.config);
    if (cfg.status === "live") {
      const { data: cm } = await db.from("site_content").select("value").eq("key", "config.community").maybeSingle(); const comm = parseCommunityConfig(cm?.value ?? {});
      if (cfg.ctaTarget === "whatsapp_channel" && !(comm.ok && comm.value.whatsappChannelUrl)) return bad("Save the WhatsApp Channel link in Community first, so the main button is never a dead link.", 409);
      if (cfg.kind === "giveaway" && cfg.giveawayKey) {
        const { data: g } = await db.from("giveaways").select("status,prize_confirmed").eq("key", cfg.giveawayKey).maybeSingle();
        if (!g || !(g as { prize_confirmed: boolean }).prize_confirmed) return bad("Confirm the prizes (stock) in Community > Community Draw before the pop-up can promise them.", 409);
        if (cfg.phase === "giveaway" && (g as { status: string }).status === "draft") return bad("Approve the giveaway before switching the pop-up to the giveaway phase.", 409);
      }
    }
    const { error } = await db.from("site_content").upsert({ key: "config.popup", value: cfg, updated_at: new Date().toISOString() }, { onConflict: "key" }); if (error) return bad("Could not save.", 500);
    await audit(db, userId, "popup.config", cfg.campaign, { status: cfg.status, phase: cfg.phase, kind: cfg.kind }); revalidateTag("settings", "max");
    return NextResponse.json({ ok: true, config: cfg });
  });
}
