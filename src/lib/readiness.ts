/**
 * Product readiness: a light internal pipeline from "researching" to "published", kept on the product itself
 * (`products.metadata.readiness`), so there is no separate supplier system and no schema change.
 *
 * Nothing here is public. A supplier replying never moves a product forward: only the founder does, and a product can be
 * switched on for sale only when every check below is ticked (and, in the database, at least one variant has a counted quantity).
 * Pure and unit-tested.
 */

export const STAGES = [
  ["researching", "Researching"],
  ["supplier_identified", "Supplier identified"],
  ["awaiting_quotation", "Awaiting quotation"],
  ["sample_requested", "Sample requested"],
  ["sample_received", "Sample received"],
  ["quality_assessment", "Quality assessment"],
  ["commercial_assessment", "Commercial assessment"],
  ["approved_for_purchase", "Approved for purchase"],
  ["stock_ordered", "Stock ordered"],
  ["stock_received", "Stock received"],
  ["photography_required", "Photography required"],
  ["ready_for_publication", "Ready for publication"],
  ["published", "Published"],
  ["retired", "Retired"],
] as const;

export type Stage = (typeof STAGES)[number][0];
export const STAGE_IDS: readonly Stage[] = STAGES.map(([id]) => id);
export const stageLabel = (s: Stage) => STAGES.find(([id]) => id === s)?.[1] ?? s;

/** Every one of these must be true before a product can be made available. */
export const CHECKS = [
  ["specsConfirmed", "Specifications confirmed (material, size, weight, colours)"],
  ["qualityApproved", "Quality approved on a physical sample or delivered stock"],
  ["stockCounted", "Stock received and counted"],
  ["photographyApproved", "Photography approved (genuine product images)"],
  ["priceApproved", "Price approved (landed cost and margin checked)"],
  ["infoComplete", "Customer information complete (description, care, sizing)"],
  ["fulfilmentPossible", "Fulfilment possible (packaging, weight, postage)"],
] as const;

export type CheckId = (typeof CHECKS)[number][0];
export type Readiness = { stage: Stage; checks: Record<CheckId, boolean>; notes: string; updatedAt?: string };

export const emptyReadiness = (stage: Stage = "researching"): Readiness => ({ stage, checks: Object.fromEntries(CHECKS.map(([id]) => [id, false])) as Record<CheckId, boolean>, notes: "" });

/** Reads whatever is in `metadata.readiness`, tolerating missing or malformed data. */
export function readReadiness(metadata: unknown): Readiness | null {
  const r = (metadata as { readiness?: unknown } | null | undefined)?.readiness;
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const base = emptyReadiness(STAGE_IDS.includes(o.stage as Stage) ? (o.stage as Stage) : "researching");
  const c = (o.checks ?? {}) as Record<string, unknown>;
  for (const [id] of CHECKS) base.checks[id] = c[id] === true;
  base.notes = typeof o.notes === "string" ? o.notes.slice(0, 2000) : "";
  if (typeof o.updatedAt === "string") base.updatedAt = o.updatedAt;
  return base;
}

type Parsed = { ok: true; value: Partial<Pick<Readiness, "stage" | "notes">> & { checks?: Partial<Record<CheckId, boolean>> } } | { ok: false; error: string };

export function parseReadinessPatch(b: unknown): Parsed {
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid request." };
  const o = b as Record<string, unknown>;
  const value: Extract<Parsed, { ok: true }>["value"] = {};
  if (o.stage !== undefined) { if (!STAGE_IDS.includes(o.stage as Stage)) return { ok: false, error: "Unknown stage." }; value.stage = o.stage as Stage; }
  if (o.notes !== undefined) { if (typeof o.notes !== "string" || o.notes.length > 2000) return { ok: false, error: "Notes must be text of 2000 characters or fewer." }; value.notes = o.notes; }
  if (o.checks !== undefined) {
    if (!o.checks || typeof o.checks !== "object") return { ok: false, error: "Invalid checks." };
    value.checks = {};
    for (const [k, v] of Object.entries(o.checks as Record<string, unknown>)) {
      if (!CHECKS.some(([id]) => id === k) || typeof v !== "boolean") return { ok: false, error: "Invalid check." };
      value.checks[k as CheckId] = v;
    }
  }
  return Object.keys(value).length ? { ok: true, value } : { ok: false, error: "Nothing to change." };
}

export function applyReadiness(current: Readiness | null, patch: Extract<Parsed, { ok: true }>["value"], now = new Date().toISOString()): Readiness {
  const base = current ?? emptyReadiness();
  return { stage: patch.stage ?? base.stage, notes: patch.notes ?? base.notes, checks: { ...base.checks, ...(patch.checks ?? {}) }, updatedAt: now };
}

/**
 * Why a product cannot be made available yet. Empty list = it may be switched on (the founder still does that, deliberately).
 * `countedVariants` comes from the database, not from the founder's ticks: stock is only real when a quantity has been recorded.
 */
export function publicationBlockers(r: Readiness | null, countedVariants: number): string[] {
  const out: string[] = [];
  if (!r) return ["No readiness record yet: confirm each check first."];
  for (const [id, label] of CHECKS) if (!r.checks[id]) out.push(label);
  if (countedVariants < 1) out.push("No variant has a counted quantity yet (record it under Stock)");
  if (r.stage === "retired") out.push("Retired products cannot be put on sale");
  return out;
}
