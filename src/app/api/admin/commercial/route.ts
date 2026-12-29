import { NextResponse } from "next/server";
import { withAdmin, type AdminDb } from "@/lib/admin-route";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { parseReferralConfig, referralsLive } from "@/lib/customer-referral";
import { parseJourneyConfig } from "@/lib/journeys";

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> {
  const r = await q; return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true };
}
const since = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/** One read-only commercial view for the founder: growth, sales, referrals, journeys. Figures it cannot know (spend, followers) are not invented. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [subs, orders, clicks, rewards, entries, cfg] = await Promise.all([
      soft<{ status: string; source: string | null; created_at: string }>(db.from("subscribers").select("status,source,created_at").limit(50000)),
      soft<{ total_pence: number; refunded_pence: number; paid_at: string | null; payment_status: string }>(db.from("orders").select("total_pence,refunded_pence,paid_at,payment_status").or(LIVE_ORDERS_FILTER).gte("created_at", since(30)).limit(5000)),
      soft<{ kind: string; created_at: string }>(db.from("community_events").select("kind,created_at").gte("created_at", since(30)).limit(50000)),
      soft<{ status: string }>(db.from("referral_rewards").select("status").limit(5000)),
      soft<{ created_at: string }>(db.from("giveaway_entries").select("created_at").gte("created_at", since(30)).limit(50000)),
      db.from("site_content").select("key,value").in("key", ["config.referrals", "config.journeys"]),
    ]);
    const conf = new Map<string, unknown>(((cfg.data ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
    const ref = parseReferralConfig(conf.get("config.referrals")); const jr = parseJourneyConfig(conf.get("config.journeys"));
    const paid = orders.rows.filter((o) => o.payment_status === "paid");
    const by = <T,>(rows: T[], f: (r: T) => string) => rows.reduce<Record<string, number>>((m, r) => { const k = f(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      community: { bySource: by(subs.rows.filter((s) => s.status === "subscribed"), (s) => s.source ?? "unknown"), subscribed: subs.rows.filter((s) => s.status === "subscribed").length, pending: subs.rows.filter((s) => s.status === "pending").length, newLast30: subs.rows.filter((s) => s.created_at >= since(30)).length },
      whatsappClicks30d: by(clicks.rows, (c) => c.kind), giveawayEntries30d: entries.rows.length,
      sales30d: { orders: paid.length, netPence: paid.reduce((s, o) => s + Math.max(0, o.total_pence - o.refunded_pence), 0) },
      referrals: { live: referralsLive(ref), config: ref, rewardsByStatus: by(rewards.rows, (r) => r.status) },
      journeys: jr,
      notTracked: ["Marketing spend and cost per subscriber need spend entered by the founder.", "WhatsApp follower count is self-reported; clicks are not followers."],
      ready: { subscribers: subs.ready, orders: orders.ready, events: clicks.ready, referrals: rewards.ready },
    });
  });
}
