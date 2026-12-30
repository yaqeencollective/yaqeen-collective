/**
 * Community Draw alerts: what needs the founder's attention, worked out from the database. Pure `drawAlerts` is unit-tested; `loadDrawAlerts`
 * reads the state; `runDrawAlerts` (cron) sends each alert once as a push notification. The same alerts appear on the Today screen.
 * The milestone alert is based on the follower count YOU recorded, never on link clicks.
 */
import { resolveClose, type CloseRule, type FollowerRecord } from "./community-draw";

export type DrawState = {
  followers: number | null; milestone: number;
  giveaway: { key: string; status: string; close_rule: CloseRule | null; closes_at: string | null } | null;
  counts: FollowerRecord[]; entries: { draw_status: string }[]; draws: { prize_key: string | null; notified_at: string | null; fulfilment: string }[];
};
export type DrawAlert = { key: string; title: string; body: string; url: string; kind: "milestone" | "attention" | "count" | "extended" | "due" | "winners" };
const URL = "/admin/growth#giveaway";
const ukDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/London" });

export function drawAlerts(s: DrawState, now = new Date()): DrawAlert[] {
  const out: DrawAlert[] = []; const g = s.giveaway;
  if (s.followers !== null && s.followers >= s.milestone) out.push({ key: `draw-milestone:${s.milestone}`, kind: "milestone", title: `The Channel has reached ${s.milestone} followers`, body: g && g.status === "draft" ? "Approve the giveaway so it can open." : "Time to announce it. Only post it because the count you recorded is true.", url: URL });
  if (!g) return out;
  const open = ["draft", "approved"].includes(g.status); const attention = s.entries.filter((e) => e.draw_status === "pending" || e.draw_status === "missing_info").length;
  if (open && attention > 0) out.push({ key: `draw-attention:${ukDay(now)}`, kind: "attention", title: `${attention} giveaway ${attention === 1 ? "entry needs" : "entries need"} attention`, body: "Verify the WhatsApp follow, fix missing details, then confirm.", url: URL });
  const close = g.close_rule ? resolveClose(g.close_rule, s.counts, now) : null;
  if (g.status === "approved" && close && g.close_rule) {
    const primary = Date.parse(g.close_rule.primaryClose);
    if (close.state === "awaiting_count") out.push({ key: `draw-count:${ukDay(now)}`, kind: "count", title: "Record the Channel follower count", body: "The first closing time has passed. Enter the count (and when it was true) so the closing date can be settled.", url: URL });
    else if (close.state === "extended" && now.getTime() >= primary) out.push({ key: `draw-extended:${g.close_rule.fallbackClose}`, kind: "extended", title: "Entries are extended to the final date", body: "The Channel was under the milestone, so entries stay open until the fallback date. Tell your audience.", url: URL });
    if ((close.state === "condition_met" || close.state === "extended") && now.getTime() >= Date.parse(close.closesAt)) out.push({ key: `draw-due:${close.closesAt}`, kind: "due", title: "The giveaway has closed: the draw is due", body: "Confirm the last entries, then draw the two winners.", url: URL });
  }
  const pending = s.draws.filter((d) => !d.notified_at && d.fulfilment !== "forfeited");
  if (g.status === "drawn" && pending.length) out.push({ key: `draw-winners:${pending.map((d) => d.prize_key).sort().join("+")}`, kind: "winners", title: pending.length === 2 ? "Contact both winners" : "A winner still needs contacting", body: "Message them on Instagram, then mark them notified.", url: URL });
  return out;
}

/** Reads the state from the database (admin client). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadDrawState(db: any, key = "community-draw-1"): Promise<DrawState> {
  const { data: cm } = await db.from("site_content").select("value").eq("key", "config.community").maybeSingle();
  const f = (cm?.value as { whatsappFollowers?: number | null } | null)?.whatsappFollowers ?? null;
  const { data: g } = await db.from("giveaways").select("id,key,status,close_rule,closes_at").eq("key", key).maybeSingle();
  const { data: pop } = await db.from("site_content").select("value").eq("key", "config.popup").maybeSingle();
  const milestone = Number((pop?.value as { milestone?: number } | null)?.milestone) || (g?.close_rule as CloseRule | null)?.threshold || 100;
  if (!g) return { followers: f, milestone, giveaway: null, counts: [], entries: [], draws: [] };
  const [{ data: counts }, { data: entries }, { data: draws }] = await Promise.all([
    db.from("community_follower_counts").select("followers,as_at").eq("channel", "whatsapp").order("as_at", { ascending: false }).limit(200),
    db.from("giveaway_entries").select("draw_status").eq("giveaway_id", g.id).limit(5000),
    db.from("giveaway_draws").select("prize_key,notified_at,fulfilment").eq("giveaway_id", g.id).limit(20),
  ]);
  return { followers: f, milestone, giveaway: g, counts: counts ?? [], entries: entries ?? [], draws: draws ?? [] };
}

/** Cron: sends each new alert once as a push notification, remembering what was sent so nobody is nagged. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function runDrawAlerts(db: any, now = new Date()): Promise<{ sent: string[] }> {
  const alerts = drawAlerts(await loadDrawState(db), now); if (!alerts.length) return { sent: [] };
  const { data: row } = await db.from("site_content").select("value").eq("key", "config.draw_alerts").maybeSingle();
  const done = ((row?.value && typeof row.value === "object" ? row.value : {}) as Record<string, string>); const fresh = alerts.filter((a) => !done[a.key]);
  if (!fresh.length) return { sent: [] };
  const { sendPush } = await import("./push"); const sent: string[] = [];
  for (const a of fresh) { try { await sendPush(db, { title: a.title, body: a.body, url: a.url }); done[a.key] = now.toISOString(); sent.push(a.key); } catch { /* retried on the next wake-up */ } }
  if (sent.length) await db.from("site_content").upsert({ key: "config.draw_alerts", value: done, updated_at: now.toISOString() }, { onConflict: "key" });
  return { sent };
}
