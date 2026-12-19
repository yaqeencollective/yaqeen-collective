import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { aiSpend, marginReadiness, parseInsightOp, summarise } from "@/lib/insights";
import { loadSalesForMonitor } from "@/lib/vat-data";
import site from "../../../../../data/site.json";
import { gatherDigestInput } from "@/lib/agents/data";
import { AGENT_ENGINES, runAgent } from "@/lib/agents/runner";
import { RULES_COMPOSERS, runRulesReport } from "@/lib/agents/acquisition-agents";
import { describeSchedule, parseSchedule } from "@/lib/agents/schedule";

const today = () => new Date().toISOString().slice(0, 10);

/** Reads a table that may not exist yet (migration 014 not applied): an empty result, never an error. */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> {
  const r = await q;
  return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true };
}

/** Founder business intelligence. Read-only except approving what an agent proposes and the AI spending limits; no agent exists yet. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const asOf = today();
    const now = new Date().toISOString();
    const [sales, products, costs, agents, budget, usage, approvals, reviews, schedules, runs] = await Promise.all([
      loadSalesForMonitor(db, asOf),
      db.from("products").select("handle,status").eq("status", "active"),
      db.from("launch_items").select("product_handle,unit_cost_pence"),
      soft<{ key: string; name: string; purpose: string; status: string; monthly_cap_pence: number }>(db.from("ai_agents").select("key,name,purpose,status,monthly_cap_pence").order("key")),
      soft<{ monthly_cap_pence: number }>(db.from("ai_budget").select("monthly_cap_pence").limit(1)),
      soft<{ agent_key: string; cost_pence: number; occurred_at: string }>(db.from("ai_usage").select("agent_key,cost_pence,occurred_at").gte("occurred_at", `${now.slice(0, 7)}-01T00:00:00.000Z`).limit(5000)),
      soft<{ id: string; agent_key: string; kind: string; title: string; status: string; created_at: string; payload: unknown }>(db.from("ai_approvals").select("id,agent_key,kind,title,status,created_at,payload").in("status", ["proposed", "approved"]).order("created_at", { ascending: false }).limit(50)),
      db.from("reviews").select("status", { count: "exact", head: false }).limit(1000),
      soft<{ agent_key: string; cron: string; enabled: boolean }>(db.from("ai_schedules").select("agent_key,cron,enabled")),
      soft<{ agent_key: string; trigger: string; status: string; summary: string | null; error: string | null; started_at: string }>(db.from("ai_runs").select("agent_key,trigger,status,summary,error,started_at").order("started_at", { ascending: false }).limit(40)),
    ]);
    const handles = ((products.data ?? []) as { handle: string }[]).map((p) => p.handle);
    const revs = (reviews.data ?? []) as { status: string }[];
    const cap = budget.rows[0]?.monthly_cap_pence ?? 0;
    return NextResponse.json({
      summary: summarise(sales.sales, asOf),
      counts: sales.counts,
      margin: marginReadiness(handles, (costs.data ?? []) as { product_handle: string; unit_cost_pence: number | null }[]),
      reviews: { pending: revs.filter((r) => r.status === "pending").length, approved: revs.filter((r) => r.status === "approved").length },
      ai: {
        ready: agents.ready,
        agents: agents.rows.map((a) => {
          const sch = schedules.rows.find((x) => x.agent_key === a.key);
          const parsed = sch ? parseSchedule(sch.cron) : null;
          const last = runs.rows.find((r) => r.agent_key === a.key);
          return { ...a, engine: AGENT_ENGINES[a.key] ?? "model", schedule: sch ? { when: sch.cron, enabled: sch.enabled, label: parsed ? describeSchedule(parsed) : "Unreadable" } : null, lastRun: last ? { at: last.started_at, status: last.status, trigger: last.trigger, summary: last.summary, error: last.error } : null };
        }),
        approvals: approvals.rows,
        spend: aiSpend(usage.rows, now, cap),
        cron: { configured: Boolean(process.env.CRON_SECRET), emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) },
      },
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const p = parseInsightOp(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const o = p.value;
    if (o.op === "decide" || o.op === "executed") {
      // An item bound to an exact action is decided in Agents, where the reviewed action is on screen and its hash is sent.
      const { data: cur } = await db.from("ai_approvals").select("action_hash").eq("id", o.id).maybeSingle();
      if (cur?.action_hash) return bad("Review this one in Agents, where you can see the exact action you are approving.", 409);
      const patch = o.op === "decide" ? { status: o.decision, decided_by: `admin:${userId}`, decided_at: new Date().toISOString() } : { status: "executed" };
      const { data, error } = await db.from("ai_approvals").update(patch).eq("id", o.id).select("id").maybeSingle();
      if (error || !data) return bad("That item has already been decided or no longer exists.", 409);
      await audit(db, userId, `ai.approval.${o.op === "decide" ? o.decision : "executed"}`, o.id);
      return NextResponse.json({ ok: true });
    }
    if (o.op === "budget") {
      const { error } = await db.from("ai_budget").update({ monthly_cap_pence: o.capPence, updated_at: new Date().toISOString() }).eq("id", true);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "ai.budget", "ai_budget", { capPence: o.capPence });
      return NextResponse.json({ ok: true });
    }
    if (o.op === "run") {
      const composer = RULES_COMPOSERS[o.key];   // social, affiliate and ramadan have their own reports; only Insights uses the weekly digest
      const r = composer ? await runRulesReport(db, o.key, "manual", composer) : await runAgent(db, o.key, "manual", { gather: gatherDigestInput, ownerEmail: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail });
      if (!r.ok) return bad(r.error, r.status);
      await audit(db, userId, "ai.run", o.key, { runId: r.runId });
      return NextResponse.json({ ok: true, summary: r.summary });
    }
    if (o.op === "schedule") {
      if (AGENT_ENGINES[o.key] !== "rules" && o.enabled) return bad("This agent cannot be scheduled until an AI model provider is connected.", 409);
      const when = o.when ?? "weekly@1@6";
      const { data: ag } = await db.from("ai_agents").select("key").eq("key", o.key).maybeSingle();
      if (!ag) return bad("Unknown agent.", 404);
      const { data: ex } = await db.from("ai_schedules").select("id").eq("agent_key", o.key).limit(1);
      const { error } = ex?.[0]
        ? await db.from("ai_schedules").update({ enabled: o.enabled, ...(o.when && { cron: o.when }) }).eq("id", ex[0].id)
        : await db.from("ai_schedules").insert({ agent_key: o.key, label: "Weekly report", cron: when, enabled: o.enabled });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "ai.schedule", o.key, { enabled: o.enabled, when: o.when ?? null });
      return NextResponse.json({ ok: true });
    }
    // Activating an agent needs a monthly limit on it and overall: a zero limit means nothing can be spent.
    // Agents that run on rules cost nothing, so they need no limit.
    if (o.status === "active" && AGENT_ENGINES[o.key] !== "rules") {
      const [b, a] = await Promise.all([db.from("ai_budget").select("monthly_cap_pence").limit(1), db.from("ai_agents").select("monthly_cap_pence").eq("key", o.key).maybeSingle()]);
      const capNow = o.capPence ?? a.data?.monthly_cap_pence ?? 0;
      if ((b.data?.[0]?.monthly_cap_pence ?? 0) <= 0 || capNow <= 0) return bad("Set a monthly spending limit (overall and for this agent) before switching it on.", 409);
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (o.status) patch.status = o.status;
    if (o.capPence !== undefined) patch.monthly_cap_pence = o.capPence;
    const { data, error } = await db.from("ai_agents").update(patch).eq("key", o.key).select("key").maybeSingle();
    if (error || !data) return bad("Unknown agent.", 404);
    await audit(db, userId, "ai.agent", o.key, { status: o.status ?? null, capPence: o.capPence ?? null });
    return NextResponse.json({ ok: true });
  });
}
