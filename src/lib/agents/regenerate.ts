import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import { catalogueLine, type CatalogueItem } from "./content-pack";
import type { LibraryAsset } from "../content-library";
import { claimFlags, type Item } from "../acquisition/content";

/**
 * Regenerate ONE section of ONE calendar item (hook, caption, script or call to action). One small model call for one field, never the whole
 * pack, so a founder who dislikes a hook pays for a hook. The reply is checked against the same house style and claim rules before it is
 * offered, and it replaces nothing by itself: the caller shows it and the founder saves it.
 */
export const SECTIONS = ["hook", "caption", "script", "cta"] as const;
export type Section = (typeof SECTIONS)[number];
const LIMIT: Record<Section, number> = { hook: 120, caption: 600, script: 1500, cta: 60 };
const STYLE = /!|[—–]|\p{Extended_Pictographic}/u;
const SYSTEM = [
  "You rewrite one section of a social media post for Yaqeen Collective, a Deen-driven British Muslim lifestyle brand. Calm, modest, specific, premium. Never hype.",
  "Use only facts written in the product text provided. Never invent specifications, materials, prices, stock, delivery, discounts, reviews, customer claims or personal experience.",
  "Never quote or attribute scripture or hadith. Plain British English. No exclamation marks, emoji or dashes of any kind.",
  "Return only the new text for the one section asked for.",
].join(" ");
const SCHEMA = { type: "object", additionalProperties: false, required: ["text"], properties: { text: { type: "string" } } } as const;

export type RegenResult = { ok: true; text: string; flags: string[]; costPence: number; runId: string } | { ok: false; error: string };

export async function regenerateSection(db: AdminDb, item: Item & { title: string }, section: Section, catalogue: CatalogueItem[], library: LibraryAsset[], opts: { note?: string; deps?: GenerateDeps } = {}): Promise<RegenResult> {
  const product = catalogue.find((c) => c.handle === item.product_handles[0]);
  if (!product) return { ok: false, error: "This item has no catalogue product, so there is nothing true to write from." };
  const { data: run } = await db.from("ai_runs").insert({ agent_key: "content", trigger: "manual", workflow: "regenerate_item", data_sources: ["content_items", "products"] }).select("id").single();
  if (!run) return { ok: false, error: "Could not start." };
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const current = (item as unknown as Record<string, unknown>)[section];
  const user = [
    `Section to rewrite: ${section} (at most ${LIMIT[section]} characters).`,
    `Post: ${item.title}. Format: ${item.format}. Platform: ${item.platform}. Audience goal: ${item.pillar.replace(/_/g, " ")}.`,
    `Current ${section}: ${typeof current === "string" && current ? current : "(none yet)"}`,
    item.hook && section !== "hook" ? `Hook: ${item.hook}` : "",
    opts.note ? `Founder's note on what to change: ${opts.note.slice(0, 300)}` : "Make it clearly different from the current text.",
  ].filter(Boolean).join("\n");
  const r = await generate(db, { agentKey: "content", runId: run.id, workflow: "regenerate_item", system: SYSTEM, user, untrusted: [{ label: "product", text: catalogueLine(product) }], schema: SCHEMA as never, maxOutputTokens: 1500, effort: "low" }, opts.deps);
  if (!r.ok) { await finish({ status: "failed", error: r.message.slice(0, 300), est_cost_pence: r.usage?.costPence ?? 0 }); return { ok: false, error: r.message }; }
  const text = String((r.data as { text?: unknown }).text ?? "").trim();
  const meter = { model: r.usage.model, input_tokens: r.usage.inputTokens, output_tokens: r.usage.outputTokens, cost_pence: r.usage.costPence };
  const reject = async (why: string) => { await finish({ status: "failed", error: why, est_cost_pence: r.usage.costPence, output: meter }); return { ok: false as const, error: why }; };
  if (!text) return reject("The model returned nothing usable. Nothing was changed.");
  if (text.length > LIMIT[section]) return reject(`The new ${section} was too long. Nothing was changed.`);
  if (STYLE.test(text)) return reject("The new text broke the house style (exclamation marks, emoji or dashes). Nothing was changed.");
  const flags = claimFlags({ hook: null, script: null, caption: null, cta: null, on_screen_text: [], asset_ids: item.asset_ids, product_handles: item.product_handles, [section === "cta" ? "cta" : section]: text } as never, catalogue, library);
  await finish({ status: "succeeded", summary: `Rewrote the ${section} of one calendar item`, est_cost_pence: r.usage.costPence, output: { ...meter, section, flags } });
  return { ok: true, text, flags, costPence: r.usage.costPence, runId: run.id };
}
