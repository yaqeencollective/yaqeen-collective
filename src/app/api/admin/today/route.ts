import { NextResponse } from "next/server";
import { withAdmin, type AdminDb } from "@/lib/admin-route";
import { buildManifest, platformLabel, stageOf, withStatus, type StatusRow } from "@/lib/content-queue";
import { loadRows, rowsToQueue } from "@/lib/editorial-store";
import { checkClaims } from "@/lib/claims-check";
import { drawAlerts, loadDrawState } from "@/lib/draw-alerts";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { loadFinance } from "@/lib/finance/data";
import { parseJourneyConfig } from "@/lib/journeys";
import { parseReferralConfig } from "@/lib/customer-referral";

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const r = await q; return r.error ? [] : r.data ?? []; }
type Next = { label: string; href: string };
type Card = { key: string; title: string; headline: string; detail?: string; tone?: "warn"; next?: Next };
const since = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/**
 * Founder OS "Today": one read-only aggregation of everything that needs attention, each item with the next action. Nothing here changes data.
 * Figures that cannot be known (profit with unrecorded costs, followers) are labelled unknown, never estimated.
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const now = new Date();
    const [status, approvals, orders, subs, clicks, giveaways, outbox, creators, cfg, audit, fin] = await Promise.all([
      soft<StatusRow>(db.from("content_status").select("item_id,status,published_url").limit(5000)),
      soft<{ id: string; title: string; agent_key: string }>(db.from("ai_approvals").select("id,title,agent_key").eq("status", "proposed").order("created_at", { ascending: false }).limit(50)),
      soft<{ total_pence: number; refunded_pence: number | null; payment_status: string; fulfilment_status: string | null; needs_review: boolean | null; paid_at: string | null }>(db.from("orders").select("total_pence,refunded_pence,payment_status,fulfilment_status,needs_review,paid_at").or(LIVE_ORDERS_FILTER).gte("created_at", since(30)).limit(3000)),
      soft<{ status: string; created_at: string }>(db.from("subscribers").select("status,created_at").limit(50000)),
      soft<{ created_at: string }>(db.from("community_events").select("created_at").gte("created_at", since(7)).limit(20000)),
      soft<{ name: string; status: string; opens_at: string | null; closes_at: string | null; prize_confirmed: boolean }>(db.from("giveaways").select("name,status,opens_at,closes_at,prize_confirmed").order("opens_at", { ascending: true }).limit(20)),
      soft<{ created_at: string }>(db.from("email_outbox").select("created_at").eq("status", "sent").gte("created_at", since(7)).limit(5000)),
      soft<{ status: string }>(db.from("creators").select("status").limit(1000)),
      soft<{ key: string; value: unknown }>(db.from("site_content").select("key,value").in("key", ["config.referrals", "config.journeys"])),
      soft<{ action: string; subject: string | null; created_at: string; actor: string | null }>(db.from("audit_log").select("action,subject,created_at,actor").order("created_at", { ascending: false }).limit(15)),
      loadFinance(db, since(120)),
    ]);
    const imported = rowsToQueue(await loadRows(db));
    const views = withStatus([...buildManifest(), ...imported.items], [...status.filter((r) => !(r.item_id in imported.workflow)), ...imported.statuses], now).map((v) => { const w = imported.workflow[v.id]; return w ? { ...v, workflow: w, blocked: w.religious && w.verification !== "verified" ? w.verificationLabel : w.creative !== "done" ? "Artwork not finished" : null } : v; });
    const [cfgRows] = await Promise.all([soft<{ key: string; value: Record<string, unknown> }>(db.from("site_content").select("key,value").in("key", ["config.campaigns", "config.winter_inventory", "config.community"]))]);
    const cfgMap = new Map(cfgRows.map((r) => [r.key, r.value])); const winter = (cfgMap.get("config.campaigns") as Record<string, { state?: string; public?: boolean }> | undefined)?.["winter-drop"]; const inv = (cfgMap.get("config.winter_inventory") ?? {}) as { supplierCapacityNote?: string; colours?: Record<string, { customerOrdered?: number }> }; const com = (cfgMap.get("config.community") ?? {}) as { whatsappFollowers?: number | null; whatsappFollowersAt?: string | null };
    const claimFlags = checkClaims({ winterState: winter?.state ?? null, winterPublic: Boolean(winter?.public), supplierCapacityNote: inv.supplierCapacityNote ?? "", customerUnitsOrdered: Object.values(inv.colours ?? {}).reduce((a, c) => a + (c.customerOrdered ?? 0), 0), whatsappFollowers: com.whatsappFollowers ?? null, whatsappFollowersAt: com.whatsappFollowersAt ?? null, giveaways, corpus: views.filter((v) => v.status !== "published" && v.status !== "skipped").map((v) => ({ id: v.id, title: v.title, text: `${v.caption} ${v.hook ?? ""}`, date: v.date })) });
    const artwork = Object.values(imported.workflow).filter((w) => w.creative !== "done" && w.publishing === "unpublished").length; const verifyPending = Object.values(imported.workflow).filter((w) => w.religious && w.verification !== "verified" && w.publishing === "unpublished").length;
    const todayPosts = views.filter((v) => v.today && v.status === "ready" && !v.blocked);
    const todayAll = views.filter((v) => v.today && v.status !== "skipped");
    const tomorrowStr = new Date(new Date(`${views.find((v) => v.today)?.date ?? now.toISOString().slice(0, 10)}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);
    const tomorrowAll = views.filter((v) => v.date === tomorrowStr && v.status !== "skipped");
    const brief = (v: (typeof views)[number]) => ({ id: v.id, title: v.title, platform: platformLabel(v.platform), time: v.time, stage: stageOf(v), status: v.status, asset: v.assets[0]?.src ?? null, assets: v.assets.map((a) => a.src), caption: [v.caption, v.hashtags.join(" ")].filter(Boolean).join("\n\n"), published: v.status === "published" });
    const needApproval = views.filter((v) => (v.today || v.overdue) && v.status === "draft");
    const overdue = views.filter((v) => v.overdue);
    const paid = orders.filter((o) => o.payment_status === "paid");
    const unfulfilled = paid.filter((o) => (o.fulfilment_status ?? "unfulfilled") === "unfulfilled").length;
    const review = orders.filter((o) => o.needs_review).length;
    const net30 = paid.reduce((s, o) => s + Math.max(0, o.total_pence - (o.refunded_pence ?? 0)), 0);
    const conf = new Map(cfg.map((r) => [r.key, r.value])); const ref = parseReferralConfig(conf.get("config.referrals")); const jr = parseJourneyConfig(conf.get("config.journeys"));
    const noCost = [...new Set(fin.variants.map((v) => v.handle))].filter((h) => !fin.costs.some((c) => c.productHandle === h));
    const liveVariants = fin.variants.filter((v) => !/djellaba/.test(v.handle));
    const outOfStock = liveVariants.filter((v) => v.onHand === 0).length;
    const subscribed = subs.filter((s) => s.status === "subscribed").length;
    const upcoming = giveaways.filter((g) => g.status !== "closed" && g.status !== "drawn");
    const ramadanDays = Math.ceil((Date.UTC(2027, 1, 8) - now.getTime()) / 86_400_000);

    const drawCards = drawAlerts(await loadDrawState(db).catch(() => ({ followers: null, milestone: 100, giveaway: null, counts: [], entries: [], draws: [] })), now);
    const priorities: Card[] = [
      ...drawCards.map((a) => ({ key: a.key, title: "Giveaway", headline: a.title, detail: a.body, tone: a.kind === "due" || a.kind === "count" || a.kind === "winners" ? ("warn" as const) : undefined, next: { label: "Open the giveaway", href: "#giveaway" } })),
      ...claimFlags.filter((f) => f.level === "warn").map((f) => ({ key: `claim-${f.key}`, title: "Check before posting", headline: f.title, detail: f.detail, tone: "warn" as const, next: { label: f.label, href: f.href } })),
      ...(artwork ? [{ key: "artwork", title: "Artwork queue", headline: `${artwork} imported item${artwork === 1 ? "" : "s"} need artwork`, detail: "Ask Claude: Produce this week's artwork. Nothing is published or approved by producing it.", next: { label: "Open the queue", href: "#content" } }] : []),
      ...(verifyPending ? [{ key: "verify", title: "Religious sources", headline: `${verifyPending} imported item${verifyPending === 1 ? "" : "s"} awaiting source verification`, tone: "warn" as const, next: { label: "Review sources", href: "#content" } }] : []),
      ...(todayPosts.length ? [{ key: "post", title: "Post today", headline: `${todayPosts.length} ready: ${[...new Set(todayPosts.map((p) => platformLabel(p.platform)))].join(", ")}`, detail: todayPosts.map((p) => `${p.time} ${p.title}`).slice(0, 4).join(" · "), next: { label: "Open content", href: "#content" } }] : []),
      ...(approvals.length + needApproval.length ? [{ key: "approve", title: "Approvals", headline: `${approvals.length + needApproval.length} waiting for you`, detail: [...needApproval.map((n) => n.title), ...approvals.map((a) => a.title)].slice(0, 3).join(" · "), tone: "warn" as const, next: { label: "Review", href: approvals.length ? "#approvals" : "#content" } }] : []),
      ...(overdue.length ? [{ key: "overdue", title: "Overdue posts", headline: `${overdue.length} past their date and not published`, tone: "warn" as const, next: { label: "Catch up", href: "#content" } }] : []),
      ...(unfulfilled ? [{ key: "ship", title: "To dispatch", headline: `${unfulfilled} paid order${unfulfilled === 1 ? "" : "s"} not yet fulfilled`, next: { label: "Open orders", href: "/admin/orders" } }] : []),
      ...(review ? [{ key: "review", title: "Orders to review", headline: `${review} flagged for review`, tone: "warn" as const, next: { label: "Open orders", href: "/admin/orders" } }] : []),
    ];
    const cards: Card[] = [
      { key: "revenue", title: "Revenue (30 days)", headline: `£${(net30 / 100).toFixed(2)} net`, detail: `${paid.length} paid order${paid.length === 1 ? "" : "s"}. Profit is ${noCost.length ? "unknown until product costs are entered" : "in Finance"}.`, next: { label: "Finance", href: "/admin/finance" } },
      { key: "stock", title: "Inventory", headline: outOfStock ? `${outOfStock} variants at zero stock` : "No live variants at zero", detail: "Winter djellaba stock is a placeholder until the supplier confirms.", tone: outOfStock ? "warn" : undefined, next: { label: "Stock", href: "/admin/inventory" } },
      { key: "community", title: "Community and WhatsApp", headline: `${subscribed} subscribers · ${subs.filter((s) => s.created_at >= since(7)).length} new this week`, detail: `${clicks.length} WhatsApp Channel clicks in 7 days (clicks are not followers).`, next: { label: "Community", href: "/admin/community" } },
      { key: "giveaways", title: "Giveaways", headline: upcoming.length ? `${upcoming.length} in draft or open` : "None planned", detail: upcoming.slice(0, 3).map((g) => `${g.name}${g.prize_confirmed ? "" : " (prize unconfirmed)"}`).join(" · "), next: { label: "Manage", href: "/admin/community" } },
      { key: "email", title: "Email", headline: `${outbox.length} sent in 7 days`, detail: `Journeys: welcome ${jr.welcome}, after purchase ${jr.post_purchase}, win-back ${jr.winback}. Referrals ${ref.enabled && ref.approved ? "on" : "off"}.`, next: { label: "Emails and journeys", href: "#emails" } },
      { key: "partners", title: "Creators and partners", headline: `${creators.length} on record`, detail: `${creators.filter((c) => c.status === "agreed" || c.status === "active").length} with agreed terms. No outreach is sent without your approval.`, next: { label: "Partners", href: "#partners" } },
      { key: "ramadan", title: "Ramadan and Eid", headline: ramadanDays > 0 ? `About ${ramadanDays} days to Ramadan (provisional, depends on moon sighting)` : "Ramadan season", detail: "Giveaway drafts exist; Ramadan, Eid and gifting pages are not public yet.", next: { label: "Plan", href: "#calendar" } },
    ];
    const dependencies: Card[] = [
      ...(noCost.length ? [{ key: "costs", title: "Product costs", headline: `${noCost.length} product${noCost.length === 1 ? "" : "s"} without a recorded cost`, detail: "Promotions, referrals and commission refuse to run without them.", tone: "warn" as const, next: { label: "Enter costs", href: "/admin/finance" } }] : []),
      ...giveaways.filter((g) => !g.prize_confirmed && g.status !== "closed").slice(0, 3).map((g) => ({ key: `prize-${g.name}`, title: "Prize to confirm", headline: g.name, detail: "Needs stock and cost confirmed before approval.", next: { label: "Open giveaways", href: "/admin/community" } })),
      { key: "photos", title: "Winter photography", headline: "Final product campaigns wait for real photos", detail: "Posts use labelled design visualisations until then." },
    ];
    return NextResponse.json({
      generatedAt: now.toISOString(), today: todayAll.map(brief), tomorrow: tomorrowAll.map(brief), claims: claimFlags, priorities, cards, dependencies,
      outcomes: audit.map((a) => ({ at: a.created_at, what: a.action.replace(/[._]/g, " "), subject: a.subject })),
    });
  });
}
