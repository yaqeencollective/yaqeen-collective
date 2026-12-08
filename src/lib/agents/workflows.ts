import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import { propose } from "./approvals";
import { CONTENT_PACK_SCHEMA, CONTENT_SYSTEM, contentPackPrompt, contentStatusOf, sanitisePack, type CatalogueItem, type Pack } from "./content-pack";
import { libraryCoverage, toLibrary, type AssetRow, type LibraryAsset } from "../content-library";
import { BlockedError, type Handler, type Job } from "./queue";
import { agentDef } from "./registry";
import { gatherDigestInput } from "./data";
import { runAgent } from "./runner";

/**
 * The workflows agents can run, keyed `${agent}:${workflow}`. Rules workflows cost nothing. Model workflows go through generate(),
 * so they cannot run without a connected provider, an active agent, an allowed model and room under every spending cap.
 */

// ───────────────────────────────────────────────────────────────────────── weekly content plan (first model workflow)

export type { CatalogueItem } from "./content-pack";

/** Pure-ish: reads the live catalogue and shapes it for the content agent. Only available products; status comes from counted stock. */
export async function loadContentCatalogue(db: AdminDb): Promise<CatalogueItem[]> {
  const { data: rows } = await db.from("products").select("id,handle,title,subtitle,type,summary,specs,highlights,lifecycle,purchasable").eq("available", true).order("position", { ascending: true }).limit(60);
  const { data: vars } = await db.from("product_variants").select("product_id,inventory_quantity").limit(2000);
  const { data: imgs } = await db.from("product_images").select("product_id").limit(2000);
  const units = new Map<string, number>(); const photos = new Map<string, number>();
  for (const v of (vars ?? []) as { product_id: string; inventory_quantity: number | null }[]) units.set(v.product_id, (units.get(v.product_id) ?? 0) + Math.max(0, v.inventory_quantity ?? 0));
  for (const i of (imgs ?? []) as { product_id: string }[]) photos.set(i.product_id, (photos.get(i.product_id) ?? 0) + 1);
  return ((rows ?? []) as Record<string, unknown>[]).map((r) => ({
    handle: String(r.handle), title: String(r.title), subtitle: (r.subtitle as string | null) ?? null, type: (r.type as string | null) ?? null, summary: (r.summary as string | null) ?? null,
    specs: r.specs == null ? null : typeof r.specs === "string" ? r.specs : JSON.stringify(r.specs), highlights: r.highlights == null ? null : typeof r.highlights === "string" ? r.highlights : JSON.stringify(r.highlights),
    status: contentStatusOf({ lifecycle: r.lifecycle as string | null, purchasable: r.purchasable as boolean | null, countedUnits: units.get(String(r.id)) ?? 0 }),
    images: photos.get(String(r.id)) ?? 0,
  }));
}

/** Approved, rights-cleared assets only, reduced to what the agent may see. A missing table (migration 019 not applied) means an empty library, never a failed run. */
export async function loadContentLibrary(db: AdminDb): Promise<LibraryAsset[]> {
  try {
    const { data, error } = await db.from("content_assets").select("id,kind,title,width,height,duration_seconds,product_handles,tags,status,rights,creator_handle").eq("status", "approved").in("rights", ["own", "licensed", "creator_permission"]).order("created_at", { ascending: false }).limit(200);
    if (error) return [];
    return toLibrary((data ?? []) as AssetRow[]);
  } catch { return []; }
}

export async function runContentPlan(db: AdminDb, job: Pick<Job, "id">, deps: GenerateDeps & { now?: Date } = {}): Promise<{ runId: string; proposals: number; costPence: number }> {
  const catalogue = await loadContentCatalogue(db);
  const library = await loadContentLibrary(db);
  if (catalogue.length === 0) throw new BlockedError("There are no available products to plan content for.");
  const { data: run } = await db.from("ai_runs").insert({ agent_key: "content", trigger: "schedule", workflow: "weekly_content_plan", data_sources: ["products", "product_variants", "product_images", "content_assets"], job_id: job.id }).select("id").single();
  if (!run) throw new Error("Could not start the run.");
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const p = contentPackPrompt(catalogue, library);
  const r = await generate(db, { agentKey: "content", runId: run.id, workflow: "weekly_content_plan", system: CONTENT_SYSTEM, user: p.user, untrusted: p.untrusted, schema: CONTENT_PACK_SCHEMA, maxOutputTokens: 4000 }, deps);
  if (!r.ok) {
    await finish({ status: "failed", error: r.message.slice(0, 400), est_cost_pence: r.usage?.costPence ?? 0 });
    // Reasons a retry cannot fix are blocked, not retried; transient provider errors may retry.
    if (["not_connected", "paused", "budget", "request_limit", "not_allowed", "unknown_agent", "bad_request"].includes(r.reason)) throw new BlockedError(r.message);
    throw new Error(r.message);
  }
  const { pack, dropped, ok } = sanitisePack(r.data as Pack, catalogue, library);
  const meter = { model: r.usage.model, input_tokens: r.usage.inputTokens, output_tokens: r.usage.outputTokens, cost_pence: r.usage.costPence };
  if (!ok) {
    await finish({ status: "failed", error: `Too little of the pack passed the content rules (${dropped.slice(0, 3).join("; ")})`.slice(0, 400), est_cost_pence: r.usage.costPence, output: { ...meter, dropped } });
    throw new Error("The pack broke the content rules and was discarded.");
  }
  const base = { agentKey: "content" as const, runId: run.id, kind: "social_post" as const, estimatedCostPence: 0, riskLevel: "normal" as const, risks: "Nothing is posted until you approve and publish it yourself." };
  const evidence = (handle: string) => ({ source: "catalogue", handle, status: catalogue.find((c) => c.handle === handle)?.status ?? "unknown" });
  const why = (e: Record<string, unknown>) => `${String(e.objective).replace("_", " ")} for ${String(e.audience)}`.slice(0, 240);
  for (const it of pack.days) {
    await propose(db, { ...base, title: `${it.channel === "tiktok" ? "TikTok" : "Instagram"} ${String(it.day).toUpperCase()}: ${it.product_handle}`.slice(0, 160), actionType: "social_post", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "Keeps a regular, on-brand posting rhythm." });
  }
  for (const it of pack.videos) {
    await propose(db, { ...base, title: `Video concept: ${it.title}`.slice(0, 160), actionType: "social_video_concept", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "A short-form video made from genuine Yaqeen footage and photographs." });
  }
  for (const it of pack.carousels) {
    await propose(db, { ...base, title: `Carousel concept: ${it.title}`.slice(0, 160), actionType: "social_carousel_concept", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "A carousel rendered from our own templates and product photographs." });
  }
  const total = pack.days.length + pack.videos.length + pack.carousels.length;
  await finish({ status: "succeeded", summary: `${pack.days.length} day plan, ${pack.videos.length} video and ${pack.carousels.length} carousel concepts for approval`.slice(0, 300), est_cost_pence: r.usage.costPence,
    output: { ...meter, library: libraryCoverage(library), counts: { days: pack.days.length, videos: pack.videos.length, carousels: pack.carousels.length, education: pack.education.length }, education: pack.education, dropped, quality: { checks: "deterministic content rules", accepted: total, dropped: dropped.length } } });
  return { runId: run.id, proposals: total, costPence: r.usage.costPence };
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
