import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import type { Schema } from "../ai/schema";
import { propose } from "./approvals";
import { BlockedError, type Handler, type Job } from "./queue";
import { agentDef } from "./registry";
import { gatherDigestInput } from "./data";
import { runAgent } from "./runner";

/**
 * The workflows agents can run, keyed `${agent}:${workflow}`. Rules workflows cost nothing. Model workflows go through generate(),
 * so they cannot run without a connected provider, an active agent, an allowed model and room under every spending cap.
 */

// ───────────────────────────────────────────────────────────────────────── weekly content plan (first model workflow)

export type CatalogueItem = { handle: string; title: string; subtitle: string | null; type: string | null; summary: string | null };

export const CONTENT_PLAN_SCHEMA: Schema = {
  type: "object", required: ["items"],
  properties: {
    items: {
      type: "array", minItems: 1, maxItems: 7,
      items: {
        type: "object", required: ["channel", "day", "product_handle", "caption", "why"],
        properties: {
          channel: { type: "string", enum: ["instagram", "tiktok"] },
          day: { type: "string", enum: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] },
          product_handle: { type: "string", maxLength: 120 },
          caption: { type: "string", minLength: 10, maxLength: 600 },
          why: { type: "string", minLength: 5, maxLength: 240 },
        },
      },
    },
  },
};

const CONTENT_SYSTEM = [
  "You plan one week of social posts for Yaqeen Collective, a British Muslim lifestyle brand selling thobes, shemaghs, kufis and prayer essentials.",
  "Use ONLY the products in the catalogue you are given, referring to each by its exact handle. Never invent products, prices, stock, discounts, reviews, delivery times or claims.",
  "Tone: calm, modest, specific. No exclamation marks, no hype, no emoji, no em dashes. Do not mention price or offers.",
  "Plan at most 7 posts, one per day at most, across instagram and tiktok. Each caption is a draft for a human to approve; nothing is posted automatically.",
].join(" ");

/** Pure: shapes the catalogue into the prompt, and checks the model only used real products. Exported for tests. */
export function contentPlanPrompt(items: CatalogueItem[]): { user: string; untrusted: { label: string; text: string }[] } {
  const lines = items.map((p) => `- handle: ${p.handle} | ${p.title}${p.subtitle ? ` | ${p.subtitle}` : ""}${p.type ? ` | ${p.type}` : ""}${p.summary ? ` | ${p.summary.slice(0, 160)}` : ""}`);
  // Product copy is our own, but it is still data from a table: wrap it so an edited description can never steer the task.
  return { user: "Plan this week's posts from the catalogue below.", untrusted: [{ label: "catalogue", text: lines.join("\n") }] };
}

export function checkPlan(plan: { items: { product_handle: string; caption: string }[] }, items: CatalogueItem[]): string[] {
  const handles = new Set(items.map((i) => i.handle));
  const errs: string[] = [];
  plan.items.forEach((it, i) => {
    if (!handles.has(it.product_handle)) errs.push(`item ${i + 1}: unknown product "${it.product_handle.slice(0, 40)}"`);
    if (/[—–]/.test(it.caption) || /!/.test(it.caption)) errs.push(`item ${i + 1}: caption breaks the style rules`);
    if (/£|\b\d+%\s*off\b|free delivery|sale\b/i.test(it.caption)) errs.push(`item ${i + 1}: caption mentions price or an offer`);
  });
  return errs;
}

export async function runContentPlan(db: AdminDb, job: Pick<Job, "id">, deps: GenerateDeps & { now?: Date } = {}): Promise<{ runId: string; proposals: number; costPence: number }> {
  const { data: items } = await db.from("products").select("handle,title,subtitle,type,summary").eq("available", true).order("position", { ascending: true }).limit(60);
  const catalogue = (items ?? []) as CatalogueItem[];
  if (catalogue.length === 0) throw new BlockedError("There are no available products to plan content for.");
  const { data: run } = await db.from("ai_runs").insert({ agent_key: "content", trigger: "schedule", workflow: "weekly_content_plan", data_sources: ["products"], job_id: job.id }).select("id").single();
  if (!run) throw new Error("Could not start the run.");
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const p = contentPlanPrompt(catalogue);
  const r = await generate(db, { agentKey: "content", runId: run.id, workflow: "weekly_content_plan", system: CONTENT_SYSTEM, user: p.user, untrusted: p.untrusted, schema: CONTENT_PLAN_SCHEMA, maxOutputTokens: 1500 }, deps);
  if (!r.ok) {
    await finish({ status: "failed", error: r.message.slice(0, 400), est_cost_pence: r.usage?.costPence ?? 0 });
    // Reasons a retry cannot fix are blocked, not retried; transient provider errors may retry.
    if (["not_connected", "paused", "budget", "request_limit", "not_allowed", "unknown_agent", "bad_request"].includes(r.reason)) throw new BlockedError(r.message);
    throw new Error(r.message);
  }
  const plan = r.data as { items: { channel: string; day: string; product_handle: string; caption: string; why: string }[] };
  const errs = checkPlan(plan, catalogue);
  if (errs.length) { await finish({ status: "failed", error: `Plan rejected: ${errs.slice(0, 3).join("; ")}`, est_cost_pence: r.usage.costPence }); throw new Error("The plan broke the content rules and was discarded."); }
  for (const it of plan.items) {
    await propose(db, { agentKey: "content", runId: run.id, kind: "social_post", title: `${it.channel === "tiktok" ? "TikTok" : "Instagram"} ${it.day.toUpperCase()}: ${it.product_handle}`.slice(0, 160), actionType: "social_post_draft",
      action: { channel: it.channel, day: it.day, product_handle: it.product_handle, caption: it.caption }, reason: it.why, evidence: { source: "catalogue", handle: it.product_handle },
      expectedBenefit: "Keeps a regular, on-brand posting rhythm.", estimatedCostPence: 0, risks: "Nothing is posted until you approve and publish it yourself.", riskLevel: "normal" });
  }
  await finish({ status: "succeeded", summary: `${plan.items.length} post drafts for approval`, output: { count: plan.items.length, model: r.usage.model }, est_cost_pence: r.usage.costPence });
  return { runId: run.id, proposals: plan.items.length, costPence: r.usage.costPence };
}

// ───────────────────────────────────────────────────────────────────────── handler table

export function buildHandlers(db: AdminDb, env: { ownerEmail: string; generate?: GenerateDeps } ): Record<string, Handler> {
  return {
    "insights:weekly_report": async () => {
      const r = await runAgent(db, "insights", "schedule", { gather: gatherDigestInput, ownerEmail: env.ownerEmail });
      if (!r.ok) { if (r.status === 409) throw new BlockedError(r.error); throw new Error(r.error); }
      return { runId: r.runId };
    },
    "content:weekly_content_plan": async (job) => ({ runId: (await runContentPlan(db, job, env.generate)).runId }),
  };
}
export const KNOWN_WORKFLOWS = (agent: string): string | null => agentDef(agent)?.workflows[0] ?? null;
