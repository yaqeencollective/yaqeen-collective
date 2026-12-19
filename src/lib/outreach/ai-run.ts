// Runs the model-written draft through generate() (spending caps, pause, provider checks) and the deterministic evidence checks.
// Never throws for a blocked or failing model: the caller falls back to the plain template and tells the founder why.
import type { AdminDb } from "../admin-route";
import { generate, type GenerateResult } from "../ai/generate";
import { DRAFT_SCHEMA, DRAFT_SYSTEM, DRAFT_SYSTEM_SUPPLIER, buildPrompt, checkModelDraft, type Dossier } from "./ai-draft";

export type ModelDraft = { ok: true; subject: string; body: string; claims: { text: string; sourceUrl: string }[]; why: string; products: string[]; costPence: number } | { ok: false; reason: string; message: string };
export async function runModelDraft(db: AdminDb, d: Dossier, lane: "sales" | "supplier", gen: (db: AdminDb, req: Parameters<typeof generate>[1]) => Promise<GenerateResult> = (x, r) => generate(x, r)): Promise<ModelDraft> {
  const p = buildPrompt({ ...d, lane });
  const r = await gen(db, { agentKey: lane === "sales" ? "wholesale" : "supplier", workflow: lane === "sales" ? "outreach_draft" : "supplier_draft", system: lane === "supplier" ? DRAFT_SYSTEM_SUPPLIER : DRAFT_SYSTEM, user: p.user, untrusted: p.untrusted, schema: DRAFT_SCHEMA, maxOutputTokens: 2000, effort: "low" });
  if (!r.ok) return { ok: false, reason: r.reason, message: r.message };
  const c = checkModelDraft(r.data, d);
  if (!c.ok) return { ok: false, reason: "failed_checks", message: `The model's draft failed the evidence checks: ${c.errors.join(" ")}` };
  return { ...c, costPence: r.usage.costPence };
}
