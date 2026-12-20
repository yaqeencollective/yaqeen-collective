import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import site from "../../../../../data/site.json";
import { AGENTS, deriveState, type AgentFacts, type SystemFacts } from "@/lib/agents/registry";
import { parseAgentOp } from "@/lib/agents/controls";
import { approve, approveBatch, edit, reject, requestRevision } from "@/lib/agents/approvals";
import { enqueue, missedRuns, processQueue } from "@/lib/agents/queue";
import { buildHandlers } from "@/lib/agents/workflows";
import { generate, providerStatus } from "@/lib/ai/generate";
import { BRIEF_SCHEMA, BRIEF_SCHEMA_CHECK, BRIEF_SYSTEM, briefPrompt, checkBrief } from "@/lib/agents/creative-brief";
import { CONCEPT_TYPES } from "@/lib/agents/proposal-view";
import { loadContentCatalogue } from "@/lib/agents/workflows";
import { PRICES, USD_TO_GBP } from "@/lib/ai/pricing";
import { agentValues, serviceFloor, NOT_MEASURED, type ServiceCost } from "@/lib/ai/value";
import servicesData from "../../../../../data/services.json";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

export const maxDuration = 60;

type Row = Record<string, unknown>;
async function soft(q: PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> { const r = await q; return r.error ? [] : r.data ?? []; }
const dayStartIso = (now: Date) => `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
const monthStartIso = (now: Date) => `${now.toISOString().slice(0, 7)}-01T00:00:00.000Z`;

/** Founder command centre for agents: readiness, limits, approvals, jobs, spend. Read-only except the validated operations below. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const now = new Date();
    const since30 = new Date(now.getTime() - 30 * 86_400_000).toISOString();
    const [agents, budgetRows, usage, approvals, decided, schedules, runs, jobs, prov, costs, orders, subs, quotesCount, apprAll] = await Promise.all([
      soft(db.from("ai_agents").select("*").order("key")),
      soft(db.from("ai_budget").select("*").limit(1)),
      soft(db.from("ai_usage").select("agent_key,provider,cost_pence,occurred_at,kind").gte("occurred_at", monthStartIso(now)).limit(5000)),
      soft(db.from("ai_approvals").select("*").eq("status", "proposed").order("created_at", { ascending: false }).limit(60)),
      soft(db.from("ai_approvals").select("id,agent_key,title,status,decided_by,decided_at,revision_note,revision_requested,action_type").neq("status", "proposed").order("decided_at", { ascending: false }).limit(20)),
      soft(db.from("ai_schedules").select("agent_key,cron,enabled")),
      soft(db.from("ai_runs").select("id,agent_key,trigger,status,summary,error,workflow,est_cost_pence,started_at").order("started_at", { ascending: false }).limit(120)),
      soft(db.from("ai_jobs").select("id,agent_key,workflow,kind,status,attempts,max_attempts,run_after,last_error,created_at,finished_at").order("created_at", { ascending: false }).limit(40)),
      providerStatus(db),
      soft(db.from("product_costs").select("id").limit(1)),
      db.from("orders").select("id", { count: "exact", head: true }).or(LIVE_ORDERS_FILTER).eq("payment_status", "paid"),
      db.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed"),
      db.from("supplier_quotes").select("id", { count: "exact", head: true }),
      soft(db.from("ai_approvals").select("agent_key,status").gte("created_at", since30).limit(3000)),
    ]);
    const budget = (budgetRows[0] ?? {}) as { monthly_cap_pence?: number; daily_cap_pence?: number; emergency_pause?: boolean; provider_caps?: Record<string, number> };
    const sys: SystemFacts = {
      providerConnected: prov.connected, providerKeyPresent: prov.keyPresent,
      overallCapPence: budget.monthly_cap_pence ?? 0, overallDailyCapPence: budget.daily_cap_pence ?? 0, emergencyPause: Boolean(budget.emergency_pause),
      have: { costs: costs.length > 0, orders: (orders.count ?? 0) > 0, email_list: (subs.count ?? 0) > 0, instagram: false, tiktok: false, search_console: false, supplier_data: (quotesCount.count ?? 0) > 0 },
    };
    const todayIso = dayStartIso(now);
    const sum = (rows: Row[]) => rows.reduce((a, r) => a + Number(r.cost_pence ?? 0), 0);
    const runnableKeys = new Set(Object.keys(buildHandlers(db, { ownerEmail: "" })));
    const list = AGENTS.map((d) => {
      const row = (agents.find((a) => a.key === d.key) ?? {}) as Row;
      const sch = schedules.find((s) => s.agent_key === d.key) as { cron: string; enabled: boolean } | undefined;
      const mine = runs.filter((r) => r.agent_key === d.key) as { status: string; trigger: string; started_at: string; summary: string | null; error: string | null; workflow: string | null; est_cost_pence: number }[];
      const last = mine[0];
      const facts: AgentFacts = {
        status: row.status === "active" ? "active" : "paused", emergencyStopped: Boolean(row.emergency_stopped),
        monthlyCapPence: Number(row.monthly_cap_pence ?? 0), dailyCapPence: Number(row.daily_cap_pence ?? 0), allowedModels: (row.allowed_models as string[] | undefined) ?? [],
        scheduleEnabled: Boolean(sch?.enabled), lastRun: last ? { status: last.status, trigger: last.trigger, at: last.started_at } : null,
        successfulRuns30: mine.filter((r) => r.status === "succeeded" && r.started_at >= since30).length,
        pendingApprovals: approvals.filter((a) => a.agent_key === d.key).length,
      };
      const usageMine = usage.filter((u) => u.agent_key === d.key);
      return {
        key: d.key, name: d.name, objective: d.objective, dataSources: d.dataSources, tools: d.tools, prohibited: d.prohibited, engine: d.engine, tier: d.tier, maxAutonomy: d.maxAutonomy, approvalFor: d.approvalFor, workflows: d.workflows, part: d.part,
        autonomy: Number(row.autonomy_level ?? 0), status: facts.status, emergencyStopped: facts.emergencyStopped,
        caps: { monthlyPence: facts.monthlyCapPence, dailyPence: facts.dailyCapPence, perRunPence: (row.max_cost_per_run_pence as number | null) ?? null, maxRequests: Number(row.max_requests_per_run ?? 5) },
        allowedModels: facts.allowedModels,
        spend: { monthPence: sum(usageMine), todayPence: sum(usageMine.filter((u) => String(u.occurred_at) >= todayIso)), calls: usageMine.length },
        schedule: sch ? { when: sch.cron, enabled: sch.enabled } : null,
        lastRun: last ? { at: last.started_at, status: last.status, trigger: last.trigger, summary: last.summary, error: last.error, workflow: last.workflow } : null,
        readiness: deriveState(d, facts, sys),
        runnable: Boolean(runnableKeys.has(`${d.key}:${d.workflows[0]}`)),
        draftsIn: d.key === "wholesale" || d.key === "supplier" ? "/admin/outreach" : null,
      };
    });
    const { data: cr } = await db.from("ai_approvals").select("id,title,agent_key,action_type,action,decided_at").eq("status", "approved").in("action_type", [...CONCEPT_TYPES]).order("decided_at", { ascending: false }).limit(80);
    const conceptsRows = cr ?? [];
    const { data: br } = await db.from("ai_runs").select("id,output,est_cost_pence,started_at").eq("agent_key", "content").eq("workflow", "creative_brief").eq("status", "succeeded").limit(200);
    const briefRows = (br ?? []).map((x: { output: { approval_id?: string; brief?: unknown; input_tokens?: number; output_tokens?: number; cost_pence?: number } }) => ({ approvalId: x.output?.approval_id, brief: x.output?.brief, inputTokens: x.output?.input_tokens, outputTokens: x.output?.output_tokens, costPence: x.output?.cost_pence }));
    const sched = schedules as { agent_key: string; cron: string; enabled: boolean }[];
    const lastSched: Record<string, string | null> = {};
    for (const r of runs as { agent_key: string; trigger: string; started_at: string }[]) if (r.trigger === "schedule" && !(r.agent_key in lastSched)) lastSched[r.agent_key] = r.started_at;
    return NextResponse.json({
      global: {
        monthlyCapPence: sys.overallCapPence, dailyCapPence: sys.overallDailyCapPence, emergencyPause: sys.emergencyPause, providerCaps: budget.provider_caps ?? {},
        spentMonthPence: sum(usage), spentTodayPence: sum(usage.filter((u) => String(u.occurred_at) >= todayIso)),
        provider: { name: "Anthropic", keyPresent: prov.keyPresent, connected: prov.connected, lastSuccess: prov.lastSuccess },
        cron: { secretSet: Boolean(process.env.CRON_SECRET), emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) },
        preview: process.env.VERCEL_ENV !== "production",
        fxUsdToGbp: USD_TO_GBP, prices: PRICES.map((p) => ({ model: p.model, inUsd: p.inUsd, outUsd: p.outUsd, tier: p.tier, readOn: p.readOn })),
      },
      agents: list,
      value: {
        agents: agentValues({ agents: AGENTS.map((a) => ({ key: a.key, name: a.name, engine: a.engine })), usage: usage as { agent_key: string; cost_pence: number }[], runs: runs as { agent_key: string; status: string }[], approvals: apprAll as { agent_key: string; status: string }[] }),
        services: servicesData.services, floorNow: serviceFloor(servicesData.services as ServiceCost[], "now"), floorLaunch: serviceFloor(servicesData.services as ServiceCost[], "launch"),
        notMeasured: NOT_MEASURED, readOn: servicesData.readOn, note: servicesData.note,
      },
      approvals,
      decided,
      concepts: conceptsRows,
      briefs: briefRows,
      jobs: { recent: jobs, counts: { queued: jobs.filter((j) => j.status === "queued").length, running: jobs.filter((j) => j.status === "running").length, dead: jobs.filter((j) => j.status === "dead").length, cancelled: jobs.filter((j) => j.status === "cancelled").length }, missed: missedRuns(sched, lastSched, now) },
      activity: runs.slice(0, 40),
    });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const p = parseAgentOp(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const o = p.value;
    const now = new Date();
    switch (o.op) {
      case "global_caps": {
        const { error } = await db.from("ai_budget").update({ monthly_cap_pence: o.monthlyPence, daily_cap_pence: o.dailyPence, updated_at: now.toISOString() }).eq("id", true);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "ai.global_caps", "ai_budget", { monthlyPence: o.monthlyPence, dailyPence: o.dailyPence });
        return NextResponse.json({ ok: true });
      }
      case "emergency_pause": {
        const { error } = await db.from("ai_budget").update({ emergency_pause: o.on, updated_at: now.toISOString() }).eq("id", true);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, o.on ? "ai.emergency_pause.on" : "ai.emergency_pause.off", "ai_budget");
        return NextResponse.json({ ok: true });
      }
      case "provider_cap": {
        const { data } = await db.from("ai_budget").select("provider_caps").limit(1);
        const caps = { ...((data?.[0]?.provider_caps as Record<string, number> | undefined) ?? {}) };
        if (o.pence === null) delete caps[o.provider]; else caps[o.provider] = o.pence;
        const { error } = await db.from("ai_budget").update({ provider_caps: caps, updated_at: now.toISOString() }).eq("id", true);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "ai.provider_cap", o.provider, { pence: o.pence });
        return NextResponse.json({ ok: true });
      }
      case "agent_controls": {
        const { data: cur } = await db.from("ai_agents").select("status,monthly_cap_pence,daily_cap_pence,allowed_models").eq("key", o.key).maybeSingle();
        if (!cur) return bad("Unknown agent.", 404);
        const def = AGENTS.find((a) => a.key === o.key)!;
        if (o.status === "active" && def.engine === "model") {
          const { data: b } = await db.from("ai_budget").select("monthly_cap_pence,daily_cap_pence").limit(1);
          const m = o.monthlyPence ?? cur.monthly_cap_pence ?? 0, d = o.dailyPence ?? cur.daily_cap_pence ?? 0, models = o.allowedModels ?? cur.allowed_models ?? [];
          if ((b?.[0]?.monthly_cap_pence ?? 0) <= 0 || (b?.[0]?.daily_cap_pence ?? 0) <= 0 || m <= 0 || d <= 0 || models.length === 0) return bad("Before switching this agent on, set the overall and agent limits (monthly and daily) and allow at least one model.", 409);
        }
        const patch: Record<string, unknown> = { updated_at: now.toISOString() };
        if (o.autonomy !== undefined) patch.autonomy_level = o.autonomy;
        if (o.monthlyPence !== undefined) patch.monthly_cap_pence = o.monthlyPence;
        if (o.dailyPence !== undefined) patch.daily_cap_pence = o.dailyPence;
        if (o.perRunPence !== undefined) patch.max_cost_per_run_pence = o.perRunPence;
        if (o.maxRequests !== undefined) patch.max_requests_per_run = o.maxRequests;
        if (o.allowedModels !== undefined) patch.allowed_models = o.allowedModels;
        if (o.status !== undefined) patch.status = o.status;
        const { error } = await db.from("ai_agents").update(patch).eq("key", o.key);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "ai.agent_controls", o.key, { change: { ...o, op: undefined }, before: { status: cur.status, monthly: cur.monthly_cap_pence, daily: cur.daily_cap_pence } });
        return NextResponse.json({ ok: true });
      }
      case "agent_stop": {
        const { data, error } = await db.from("ai_agents").update({ emergency_stopped: o.on, ...(o.on && { status: "paused" }), updated_at: now.toISOString() }).eq("key", o.key).select("key").maybeSingle();
        if (error || !data) return bad("Unknown agent.", 404);
        await audit(db, userId, o.on ? "ai.agent_stop.on" : "ai.agent_stop.off", o.key);
        return NextResponse.json({ ok: true });
      }
      case "approve": case "reject": case "revise": case "edit": case "executed": {
        let r: { ok: true; hash?: string } | { ok: false; message: string };
        if (o.op === "approve") r = await approve(db, o.id, o.hash, userId);
        else if (o.op === "reject") r = await reject(db, o.id, userId);
        else if (o.op === "revise") r = await requestRevision(db, o.id, o.note, userId);
        else if (o.op === "edit") r = await edit(db, o.id, o.action);
        else {
          const x = await db.from("ai_approvals").update({ status: "executed" }).eq("id", o.id).eq("status", "approved").select("id").maybeSingle();
          r = x.data ? { ok: true } : { ok: false, message: "Only an approved item can be marked as done." };
        }
        if (!r.ok) return bad(r.message, 409);
        await audit(db, userId, `ai.approval.${o.op}`, o.id, r.hash ? { newHash: r.hash } : {});
        return NextResponse.json({ ok: true, ...(r.hash && { hash: r.hash }) });
      }
      case "batch": {
        const r = await approveBatch(db, o.items, userId);
        for (const id of r.approved) await audit(db, userId, "ai.approval.approve", id, { batch: true });
        return NextResponse.json({ ok: true, ...r });
      }
      case "connection_test": {
        const def = AGENTS.find((a) => a.key === o.key);
        if (!def || def.engine !== "model") return bad("Only AI agents have a connection to test.", 400);
        const r = await generate(db, { agentKey: o.key, workflow: "connection_test", system: "You are a connection test. Reply with the JSON object {\"ok\": true} and nothing else.", user: "Connection test.", schema: { type: "object", required: ["ok"], properties: { ok: { type: "boolean" } } }, maxOutputTokens: 200, effort: "low" });
        await audit(db, userId, "ai.connection_test", o.key, r.ok ? { ok: true, tokens: r.usage.inputTokens + r.usage.outputTokens, costPence: r.usage.costPence } : { ok: false, reason: r.reason });
        if (!r.ok) return NextResponse.json({ ok: false, reason: r.reason, message: r.message }, { status: r.reason === "provider_error" || r.reason === "timeout" ? 502 : 409 });
        return NextResponse.json({ ok: true, model: r.usage.model, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens, costPence: r.usage.costPence, message: "The AI provider answered. This agent is connected." });
      }
      case "develop_brief": {
        const { data: ap } = await db.from("ai_approvals").select("id,title,status,action_type,action").eq("id", o.id).maybeSingle();
        if (!ap || ap.status !== "approved" || !(CONCEPT_TYPES as readonly string[]).includes(ap.action_type)) return bad("Only an approved concept can be developed into a production pack.", 409);
        const { data: have } = await db.from("ai_runs").select("id,output").eq("agent_key", "content").eq("workflow", "creative_brief").eq("status", "succeeded").filter("output->>approval_id", "eq", ap.id).limit(1);
        if (have?.length) return NextResponse.json({ ok: true, existing: true, message: "This pack already exists. Nothing was spent." });
        const catalogue = await loadContentCatalogue(db);
        const act = (ap.action ?? {}) as Record<string, unknown>; const product = catalogue.find((c) => c.handle === act.product_handle) ?? null;
        const concept = { type: ap.action_type as string, title: ap.title as string, action: act, product };
        const { data: run } = await db.from("ai_runs").insert({ agent_key: "content", trigger: "manual", workflow: "creative_brief", data_sources: ["approved concept", "catalogue"] }).select("id").single();
        const p = briefPrompt(concept);
        const r = await generate(db, { agentKey: "content", runId: run?.id, workflow: "creative_brief", system: BRIEF_SYSTEM, user: p.user, untrusted: p.untrusted, schema: BRIEF_SCHEMA_CHECK, promptSchema: BRIEF_SCHEMA, apiSchema: BRIEF_SCHEMA_CHECK, maxOutputTokens: 8000, effort: "medium" });
        const fail = async (msg: string, cost = 0, status = 409) => { await db.from("ai_runs").update({ status: "failed", error: msg.slice(0, 400), est_cost_pence: cost, finished_at: new Date().toISOString() }).eq("id", run?.id); return NextResponse.json({ ok: false, message: msg }, { status }); };
        if (!r.ok) return fail(r.message, r.usage?.costPence ?? 0);
        const problems = checkBrief(r.data as Record<string, unknown>, concept, catalogue);
        if (problems.length) return fail(`The pack broke the content rules and was discarded (${problems.slice(0, 3).join("; ")}). It was billed ${r.usage.costPence}p. Nothing was saved.`, r.usage.costPence);
        await db.from("ai_runs").update({ status: "succeeded", summary: `Production pack for: ${ap.title}`.slice(0, 300), est_cost_pence: r.usage.costPence, finished_at: new Date().toISOString(), output: { approval_id: ap.id, brief: r.data, model: r.usage.model, input_tokens: r.usage.inputTokens, output_tokens: r.usage.outputTokens, cost_pence: r.usage.costPence } }).eq("id", run?.id);
        await audit(db, userId, "ai.develop_brief", ap.id, { tokens: r.usage.inputTokens + r.usage.outputTokens, costPence: r.usage.costPence });
        return NextResponse.json({ ok: true, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens, costPence: r.usage.costPence });
      }
      case "run_now": {
        const def = AGENTS.find((a) => a.key === o.key)!;
        const workflow = o.workflow ?? def.workflows[0];
        const q = await enqueue(db, { agentKey: o.key, workflow, kind: "manual", idempotencyKey: `manual:${o.key}:${workflow}:${now.toISOString().slice(0, 16)}`, runAfter: now });
        if (!q.created) return bad("A run for this agent was just requested. Give it a minute.", 409);
        const res = await processQueue(db, buildHandlers(db, { ownerEmail: process.env.ADMIN_ALERT_EMAIL || site.brand.supportEmail }), { worker: `admin-${userId.slice(0, 8)}`, now, limit: 1 });
        await audit(db, userId, "ai.run_now", o.key, { workflow, ...res });
        if (res.blocked) {
          const { data: j } = await db.from("ai_jobs").select("last_error").eq("id", q.id).maybeSingle();
          return NextResponse.json({ ok: false, blocked: true, message: j?.last_error ?? "Blocked." }, { status: 409 });
        }
        return NextResponse.json({ ok: res.succeeded > 0, ...res });
      }
    }
  });
}
