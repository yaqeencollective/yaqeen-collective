import { runProspectDiscovery } from "./prospect-discovery";
import { RULES_WORKFLOWS, runRulesWorkflow } from "./rules-workflows";
import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import { propose } from "./approvals";
import { packToDrafts } from "../acquisition/pack-items";
import { CONTENT_PACK_SCHEMA_API, CONTENT_PACK_SCHEMA_CHECK, CONTENT_PACK_SCHEMA, CONTENT_SYSTEM, contentPackPrompt, contentStatusOf, sanitisePack, type CatalogueItem, type Pack } from "./content-pack";
import { libraryCoverage, toLibrary, type AssetRow, type LibraryAsset } from "../content-library";
import { BlockedError, type Handler, type Job } from "./queue";
import { agentDef } from "./registry";
import { gatherDigestInput } from "./data";
import { runAgent } from "./runner";
import { RULES_COMPOSERS, runRulesReport } from "./acquisition-agents";
import { runCreatorDiscovery } from "./creator-discovery";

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
    // Database update 023 adds usage permissions. Without it, only our own footage passes (third-party permissions are "not recorded").
    const base = "id,kind,title,width,height,duration_seconds,product_handles,tags,status,rights,creator_handle";
    const withRights = await db.from("content_assets").select(`${base},rights_owner,can_repost,can_edit,can_website,can_advertise,restrictions,rights_expires_on`).eq("status", "approved").in("rights", ["own", "licensed", "creator_permission"]).order("created_at", { ascending: false }).limit(200);
    if (!withRights.error) return toLibrary((withRights.data ?? []) as AssetRow[]);
    const { data, error } = await db.from("content_assets").select(base).eq("status", "approved").in("rights", ["own", "licensed", "creator_permission"]).order("created_at", { ascending: false }).limit(200);
    if (error) return [];
    return toLibrary((data ?? []) as AssetRow[]);
  } catch { return []; }
}

/** A pack already made in the last five days. Scheduled runs stop here so the same week is never paid for twice; a manual run by the founder always goes ahead. */
async function recentPack(db: AdminDb, now: Date): Promise<string | null> {
  const since = new Date(now.getTime() - 5 * 86_400_000).toISOString();
  const { data } = await db.from("ai_runs").select("started_at").eq("agent_key", "content").eq("status", "succeeded").gte("started_at", since).order("started_at", { ascending: false }).limit(1);
  return data && data.length ? String(data[0].started_at) : null;
}

export async function runContentPlan(db: AdminDb, job: Pick<Job, "id"> & Partial<Pick<Job, "kind">>, deps: GenerateDeps & { now?: Date } = {}): Promise<{ runId: string; proposals: number; costPence: number; drafts?: number }> {
  if (job.kind === "scheduled") { const at = await recentPack(db, deps.now ?? new Date()); if (at) throw new BlockedError(`A weekly pack was already made on ${at.slice(0, 10)}. Run it by hand if you want another.`); }
  const catalogue = await loadContentCatalogue(db);
  const library = await loadContentLibrary(db);
  if (catalogue.length === 0) throw new BlockedError("There are no available products to plan content for.");
  const { data: run } = await db.from("ai_runs").insert({ agent_key: "content", trigger: "schedule", workflow: "weekly_content_plan", data_sources: ["products", "product_variants", "product_images", "content_assets"], job_id: job.id }).select("id").single();
  if (!run) throw new Error("Could not start the run.");
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const p = contentPackPrompt(catalogue, library);
  const r = await generate(db, { agentKey: "content", runId: run.id, workflow: "weekly_content_plan", system: CONTENT_SYSTEM, user: p.user, untrusted: p.untrusted, schema: CONTENT_PACK_SCHEMA_CHECK, promptSchema: CONTENT_PACK_SCHEMA_API, apiSchema: CONTENT_PACK_SCHEMA_API, maxOutputTokens: 9000, effort: "low" }, deps);
  if (!r.ok) {
    await finish({ status: "failed", error: r.message.slice(0, 400), est_cost_pence: r.usage?.costPence ?? 0 });
    // Reasons a retry cannot fix are blocked, not retried; transient provider errors may retry.
    if (["not_connected", "paused", "budget", "request_limit", "not_allowed", "unknown_agent", "bad_request", "truncated", "refused", "invalid_output"].includes(r.reason)) throw new BlockedError(r.message);
    throw new Error(r.message);
  }
  const { pack, dropped, ok } = sanitisePack(r.data as Pack, catalogue, library);
  const meter = { model: r.usage.model, input_tokens: r.usage.inputTokens, output_tokens: r.usage.outputTokens, cost_pence: r.usage.costPence };
  if (!ok) {
    await finish({ status: "failed", error: `Too little of the pack passed the content rules (${dropped.slice(0, 3).join("; ")})`.slice(0, 400), est_cost_pence: r.usage.costPence, output: { ...meter, dropped } });
    throw new Error("The pack broke the content rules and was discarded.");
  }
  // The calendar is where the founder edits and approves. If it is not there (database update 022 not applied), fall back to approval proposals.
  const { data: exB } = await db.from("ai_approvals").select("title").eq("action_type", "b2b_campaign_concept").in("status", ["proposed", "approved"]).limit(500);
  const seenB = new Set(((exB ?? []) as { title: string }[]).map((x) => x.title));
  for (const it of pack.b2b ?? []) {
    const bTitle = `B2B concept: ${String(it.segment).replace("_", " ")}: ${it.product_handle}`.slice(0, 160);
    if (seenB.has(bTitle)) continue; seenB.add(bTitle);
    await propose(db, { agentKey: "content", runId: run.id, kind: "other", title: `B2B concept: ${String(it.segment).replace("_", " ")}: ${it.product_handle}`.slice(0, 160), actionType: "b2b_campaign_concept", action: it, reason: `Marketing idea for ${String(it.segment).replace("_", " ")} organisations`, evidence: { source: "catalogue", handle: it.product_handle, status: catalogue.find((c) => c.handle === it.product_handle)?.status ?? "unknown" }, estimatedCostPence: 0, riskLevel: "normal", risks: "An idea only. Nothing is sent to any organisation; real outreach is drafted separately with sourced evidence." });
  }
  const now = deps.now ?? new Date();
  const drafts = packToDrafts(pack, catalogue, library, now.toISOString().slice(0, 10));
  const { data: existing } = await db.from("content_items").select("title,publish_on").eq("source", "agent").neq("stage", "archived").limit(500);
  const have = new Set(((existing ?? []) as { title: string; publish_on: string | null }[]).map((r) => `${r.title}|${r.publish_on ?? ""}`));
  const fresh = drafts.filter((d) => !have.has(`${d.title}|${d.publish_on ?? ""}`));
  const ins = fresh.length ? await db.from("content_items").insert(fresh.map((d) => ({ ...d, agent_run_id: run.id, updated_by: "agent:content" }))).select("id") : { data: [], error: null };
  if (!ins.error) {
    await finish({ status: "succeeded", summary: `${fresh.length} editable drafts added to the content calendar (${drafts.length - fresh.length} already there)`.slice(0, 300), est_cost_pence: r.usage.costPence,
      output: { ...meter, destination: "content_calendar", library: libraryCoverage(library), counts: { drafts: fresh.length, skipped_duplicates: drafts.length - fresh.length, education: pack.education.length }, education: pack.education, dropped } });
    return { runId: run.id, proposals: 0, drafts: fresh.length, costPence: r.usage.costPence };
  }
  const base = { agentKey: "content" as const, runId: run.id, kind: "social_post" as const, estimatedCostPence: 0, riskLevel: "normal" as const, risks: "Nothing is posted until you approve and publish it yourself." };
  // A second run in the same week must not create the same proposals again: skip any title already waiting or already approved.
  const { data: existingP } = await db.from("ai_approvals").select("action_type,title").in("status", ["proposed", "approved"]).in("action_type", ["social_post", "social_video_concept", "social_carousel_concept", "b2b_campaign_concept"]).limit(1000);
  const seen = new Set(((existingP ?? []) as { action_type: string; title: string }[]).map((x) => `${x.action_type}|${x.title}`));
  const isNew = (type: string, title: string) => { const k = `${type}|${title}`; if (seen.has(k)) return false; seen.add(k); return true; };
  let skippedDup = 0;
  const evidence = (handle: string) => ({ source: "catalogue", handle, status: catalogue.find((c) => c.handle === handle)?.status ?? "unknown" });
  const why = (e: Record<string, unknown>) => `${String(e.objective).replace("_", " ")} for ${String(e.audience)}`.slice(0, 240);
  for (const it of pack.days) {
    const dayTitle = `${it.channel === "tiktok" ? "TikTok" : "Instagram"} ${String(it.day).toUpperCase()}: ${it.product_handle}`.slice(0, 160);
    if (!isNew("social_post", dayTitle)) { skippedDup++; continue; }
    await propose(db, { ...base, title: dayTitle, actionType: "social_post", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "Keeps a regular, on-brand posting rhythm." });
  }
  for (const it of pack.videos) {
    if (!isNew("social_video_concept", `Video concept: ${it.title}`.slice(0, 160))) { skippedDup++; continue; }
    await propose(db, { ...base, title: `Video concept: ${it.title}`.slice(0, 160), actionType: "social_video_concept", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "A short-form video made from genuine Yaqeen footage and photographs." });
  }
  for (const it of pack.carousels) {
    if (!isNew("social_carousel_concept", `Carousel concept: ${it.title}`.slice(0, 160))) { skippedDup++; continue; }
    await propose(db, { ...base, title: `Carousel concept: ${it.title}`.slice(0, 160), actionType: "social_carousel_concept", action: it, reason: why(it), evidence: evidence(String(it.product_handle)), expectedBenefit: "A carousel rendered from our own templates and product photographs." });
  }
  const total = pack.days.length + pack.videos.length + pack.carousels.length;
  await finish({ status: "succeeded", summary: `${pack.days.length} day plan, ${pack.videos.length} video and ${pack.carousels.length} carousel concepts for approval${skippedDup ? ` (${skippedDup} already waiting or approved, not repeated)` : ""}`.slice(0, 300), est_cost_pence: r.usage.costPence,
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
    ...Object.fromEntries(Object.entries({ social: "publishing_queue", affiliate: "partner_monitor", ramadan: "readiness" }).map(([agent, wf]) => [`${agent}:${wf}`, (async () => {
      const r = await runRulesReport(db, agent, "schedule", RULES_COMPOSERS[agent]);
      if (!r.ok) { if (r.status === 409) throw new BlockedError(r.error); throw new Error(r.error); }
      return { runId: r.runId };
    }) as Handler])),
    ...Object.fromEntries(Object.keys(RULES_WORKFLOWS).map((k) => { const [agent, wf] = k.split(":"); return [k, (async () => {
      const r = await runRulesWorkflow(db, agent, wf, "schedule");
      if (!r.ok) { if (r.status === 409) throw new BlockedError(r.error); throw new Error(r.error); }
      return { runId: r.runId };
    }) as Handler]; })),
    "content:weekly_content_plan": async (job) => ({ runId: (await runContentPlan(db, job, env.generate)).runId }),
    "wholesale:prospect_list": async (job) => ({ runId: (await runProspectDiscovery(db, job, env.generate)).runId }),
    "creators:creator_shortlist": async (job) => ({ runId: (await runCreatorDiscovery(db, job, env.generate)).runId }),
  };
}
export const KNOWN_WORKFLOWS = (agent: string): string | null => agentDef(agent)?.workflows[0] ?? null;
