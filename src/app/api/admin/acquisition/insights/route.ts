import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { cleanMetrics, insights, summarisePerformance, SOURCES, type MetricRow, type PerfItem } from "@/lib/acquisition/performance";
import { loadMarketingProfit, loadPartnerInputs } from "@/lib/acquisition/loaders";
import { monitorPartners } from "@/lib/acquisition/monitor";
import { publishingQueue, publishingRoutes, type QueueItem } from "@/lib/acquisition/social";
import { RULES_COMPOSERS, composeRamadan, runRulesReport } from "@/lib/agents/acquisition-agents";

/**
 * Marketing performance, profitability, partner monitor, publishing queue and Ramadan readiness (Part 2A). Read-only except for two writes:
 * a metric the founder typed in (or imported), and "run this model-free agent now". Nothing here posts, pays, messages or spends model credit.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (v: unknown): v is string => typeof v === "string" && DAY.test(v) && !Number.isNaN(Date.parse(v));
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> { const r = await q; return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true }; }
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const now = new Date(); const today = now.toISOString().slice(0, 10);
    const q = new URL(req.url).searchParams;
    const to = validDay(q.get("to")) ? q.get("to")! : today; const from = validDay(q.get("from")) ? q.get("from")! : addDays(to, -29);
    const [items, metrics, conns, reports] = await Promise.all([
      soft<Record<string, unknown>>(db.from("content_items").select("id,title,pillar,platform,format,product_handles,stage,approved_at,publish_on,publish_state,platform_ref").neq("stage", "archived").limit(500)),
      soft<MetricRow>(db.from("content_metrics").select("item_id,platform,source,collected_on,metrics").limit(5000)),
      soft<{ platform: string; status: string }>(db.from("social_connections").select("platform,status")),
      soft<Record<string, unknown>>(db.from("ai_approvals").select("agent_key,title,payload,created_at").eq("kind", "report").in("agent_key", ["social", "affiliate", "ramadan"]).order("created_at", { ascending: false }).limit(12)),
    ]);
    const posted = items.rows.filter((i) => ["manually_posted", "platform_confirmed"].includes(String(i.publish_state)));
    const perf = summarisePerformance(metrics.rows, posted.map((i): PerfItem => ({ id: String(i.id), title: String(i.title), pillar: String(i.pillar), platform: String(i.platform), format: String(i.format), product_handles: (i.product_handles as string[]) ?? [] })));
    const [profit, partners, ramadan] = await Promise.all([
      loadMarketingProfit(db, from, to).catch(() => null),
      loadPartnerInputs(db, today).then((p) => monitorPartners(p, today)).catch(() => null),
      composeRamadan(db, now).catch(() => null),
    ]);
    const latest: Record<string, unknown> = {};
    for (const r of reports.rows) if (!latest[String(r.agent_key)]) latest[String(r.agent_key)] = { title: r.title, at: r.created_at, ...(r.payload as object) };
    return NextResponse.json({
      ready: items.ready && metrics.ready, from, to,
      performance: { ...perf, insights: insights(perf), eligible: posted.length },
      profitability: profit, partners, ramadan: ramadan ? { title: ramadan.title, summary: ramadan.summary, facts: ramadan.facts, actions: ramadan.actions } : null,
      queue: publishingQueue(items.rows as unknown as QueueItem[], today), routes: publishingRoutes(conns.rows), reports: latest,
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || typeof b.op !== "string") return bad("Invalid request.");
    if (b.op === "metrics.add") {
      const item = typeof b.itemId === "string" && UUID.test(b.itemId) ? b.itemId : null;
      const platform = ["instagram", "tiktok", "site"].find((p) => p === b.platform); const source = SOURCES.find((s) => s === b.source);
      if (!item || !platform || !source) return bad("Choose the post, the platform and where the numbers came from.");
      if (!validDay(b.collectedOn) || b.collectedOn > new Date().toISOString().slice(0, 10)) return bad("Use the day you read the numbers (not in the future).");
      const m = cleanMetrics(b.metrics); if (!m.ok) return bad(m.error);
      // The post must exist, and have actually been posted: numbers cannot be recorded for something that has not gone out.
      const { data: it } = await db.from("content_items").select("id,publish_state").eq("id", item).maybeSingle();
      if (!it) return bad("Unknown post.", 404);
      if (!["manually_posted", "platform_confirmed"].includes(String(it.publish_state))) return bad("Record that it was posted before adding results.");
      const { error } = await db.from("content_metrics").upsert({ item_id: item, platform, source, collected_on: b.collectedOn, metrics: m.metrics }, { onConflict: "item_id,platform,source,collected_on" });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "marketing.metrics_add", item, { platform, source, keys: Object.keys(m.metrics) });
      return NextResponse.json({ ok: true });
    }
    if (b.op === "agent.run") {
      const key = typeof b.key === "string" ? b.key : ""; const compose = RULES_COMPOSERS[key];
      if (!compose) return bad("That agent does not run from here.");
      const r = await runRulesReport(db, key, "manual", compose);
      if (!r.ok) return bad(r.error, r.status);
      await audit(db, userId, "ai.run", key, { runId: r.runId });
      return NextResponse.json({ ok: true, summary: r.summary });
    }
    return bad("Unknown action.");
  });
}
