import "server-only";
import { renderDesign } from "./email-design";
import { deliver, emailConfigured } from "./email";
import { sendPush } from "./push";
import { loadRows, rowsToQueue } from "./editorial-store";
import { buildManifest, dailyBriefing, ukDate, ukHour, withStatus, platformLabel, type StatusRow } from "./content-queue";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
const SITE = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ? (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com") : "https://yaqeencollective.com").replace(/\/$/, "");

/**
 * The morning email: what to post today (grouped, one email for every platform) and what needs approval. Sent once per UK day, at or after the
 * founder's chosen hour (default 7:00 UK, `config.notifications.hourUK`). Sends nothing when there is nothing to post or approve.
 */
export async function sendDailyBriefing(db: Db, now = new Date(), opts: { test?: boolean } = {}): Promise<{ sent: boolean; reason?: string }> {
  if (!emailConfigured()) return { sent: false, reason: "email not configured" };
  const { data: cfg } = await db.from("site_content").select("value").eq("key", "config.notifications").maybeSingle();
  const c = (cfg?.value ?? {}) as { enabled?: boolean; hourUK?: number };
  if (c.enabled === false && !opts.test) return { sent: false, reason: "switched off" };
  const hour = typeof c.hourUK === "number" && c.hourUK >= 0 && c.hourUK <= 23 ? c.hourUK : 7;
  if (!opts.test && ukHour(now) < hour) return { sent: false, reason: "before the briefing hour" };
  const [{ data: rows }, { count }] = await Promise.all([db.from("content_status").select("item_id,status,published_url").limit(5000), db.from("ai_approvals").select("id", { count: "exact", head: true }).eq("status", "proposed")]);
  const imported = rowsToQueue(await loadRows(db));
  const views = withStatus([...buildManifest(), ...imported.items], [...((rows ?? []) as StatusRow[]).filter((r) => !(r.item_id in imported.workflow)), ...imported.statuses], now);
  let b = dailyBriefing(views, count ?? 0);
  if (!b && opts.test) b = { subject: "Yaqeen — Your daily founder briefing (test)", post: [], toApprove: [], pendingApprovals: 0, platforms: [] };
  if (!b) return { sent: false, reason: "nothing to post or approve" };
  const to = process.env.FOUNDER_EMAIL || process.env.ADMIN_ALERT_EMAIL; if (!to) return { sent: false, reason: "no recipient" };
  const rowsOut = [
    ...b.post.map((p) => ({ label: `${platformLabel(p.platform)} · ${p.time}`, value: p.title })),
    ...b.toApprove.map((p) => ({ label: "Approve", value: `${p.title} (${platformLabel(p.platform)})` })),
    ...(b.pendingApprovals ? [{ label: "Waiting in Approvals", value: `${b.pendingApprovals} item${b.pendingApprovals === 1 ? "" : "s"}` }] : []),
  ];
  const first = b.post.find((p) => p.assets[0])?.assets[0]?.src;
  const em = renderDesign({
    kind: "service", theme: "ivory", title: b.subject, preheader: b.post.length ? `${b.post.length} ready to publish today.` : "Something needs your approval.",
    headline: b.post.length ? "Today's posts are ready." : opts.test ? "This is a test briefing." : "Nothing is approved for today yet.", greeting: "Good morning.",
    paragraphs: [b.post.length ? "Open the dashboard to save each image, copy each caption and mark it published once it is live." : "Content is waiting for religious verification, artwork or your approval. Nothing is ready to publish until you approve it."],
    details: { rows: rowsOut }, hero: first ? { src: first, alt: "Preview of the first post" } : null,
    cta: { label: "Open today's content", href: `${SITE()}/admin/growth#content` }, note: "You will not get this email on days with nothing to post or approve.", unsubscribe: null,
  });
  const r = await deliver(db, "daily_briefing", { to, subject: b.subject, text: em.text, html: em.html }, { dedupeKey: opts.test ? `daily-briefing-test:${now.getTime()}` : `daily-briefing:${ukDate(now)}` });
  if (r.sent) { try { await sendPush(db, { title: b.subject, body: b.post.length ? `${b.post.length} ready to post today.` : "Open the app.", url: "/admin/growth#content" }); } catch { /* push is a bonus; the email is the record */ } }
  return { sent: Boolean(r.sent), reason: r.sent ? undefined : r.reason };
}

/**
 * The consolidated weekly email, sent once when a weekly package has been imported: how many items per platform, what still needs religious verification, artwork and approval.
 * It never says content is ready unless it is approved; at import time nothing is, and it says so.
 */
export async function sendWeeklyBriefing(db: Db, packageId: string, items: { platform: string; date: string; title: string; religious: boolean; issues: number }[]): Promise<{ sent: boolean; reason?: string }> {
  if (!emailConfigured()) return { sent: false, reason: "email not configured" };
  const to = process.env.FOUNDER_EMAIL || process.env.ADMIN_ALERT_EMAIL; if (!to) return { sent: false, reason: "no recipient" };
  const per = new Map<string, number>(); for (const i of items) per.set(i.platform, (per.get(i.platform) ?? 0) + 1);
  const religious = items.filter((i) => i.religious).length, flagged = items.filter((i) => i.issues).length;
  const rows = [...per.entries()].map(([p, n]) => ({ label: platformLabel(p as never), value: `${n} item${n === 1 ? "" : "s"}` }));
  rows.push({ label: "Religious items to verify", value: String(religious) }, { label: "Items with notes or missing information", value: String(flagged) }, { label: "Approved and ready to publish", value: "0 (nothing is approved until you approve it)" });
  const em = renderDesign({ kind: "service", theme: "ivory", title: "Yaqeen — Your weekly content is ready", preheader: `${items.length} items imported.`, headline: "Your weekly content is imported.", greeting: "Assalamu alaykum.",
    paragraphs: [`Package ${packageId} has been imported into Founder OS. Review the religious sources, finish the artwork, then approve what you want published.`], details: { rows },
    cta: { label: "Open this week's content", href: `${SITE()}/admin/growth#content` }, note: "AI source checks are not scholar approval. You will get a short email each morning when approved content is due.", unsubscribe: null });
  const r = await deliver(db, "weekly_briefing", { to, subject: "Yaqeen — Your weekly content is ready", text: em.text, html: em.html }, { dedupeKey: `weekly-briefing:${packageId}` });
  return { sent: Boolean(r.sent), reason: r.sent ? undefined : r.reason };
}
