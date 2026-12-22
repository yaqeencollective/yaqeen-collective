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

/* ---------- Founder statuses, commercial figures, privacy ---------- */

/** The seven words the founder uses. Derived from the product record and the readiness stage; never stored twice. */
export const FOUNDER_STATUSES = [
  ["published", "Published"],
  ["ready_to_launch", "Ready to launch"],
  ["sample_testing", "Sample testing"],
  ["supplier_sourcing", "Supplier sourcing"],
  ["draft", "Draft"],
  ["archived", "Archived"],
  ["discontinued", "Discontinued"],
] as const;
export type FounderStatus = (typeof FOUNDER_STATUSES)[number][0];
export const founderStatusLabel = (s: FounderStatus) => FOUNDER_STATUSES.find(([id]) => id === s)?.[1] ?? s;

export const isPrivateTag = (tags: readonly string[] | null | undefined) => (tags ?? []).includes("private");

export function founderStatus(p: { status?: string | null; lifecycle?: string | null; tags?: readonly string[] | null }, r: Readiness | null): FounderStatus {
  if (p.status === "archived") return "archived";
  if (r?.stage === "retired") return "discontinued";
  if (p.lifecycle === "live" && p.status === "active" && !isPrivateTag(p.tags)) return "published";
  switch (r?.stage) {
    case "supplier_identified": case "awaiting_quotation": return "supplier_sourcing";
    case "sample_requested": case "sample_received": case "quality_assessment": case "commercial_assessment": return "sample_testing";
    case "approved_for_purchase": case "stock_ordered": case "stock_received": case "photography_required": case "ready_for_publication": case "published": return "ready_to_launch";
    default: return "draft";
  }
}

/** Supplier and cost figures the founder types in from real quotes. Nothing is ever estimated or defaulted here. Stored at `products.metadata.commercial`. */
export type Commercial = { supplier?: string; supplierNote?: string; wholesalePence?: number; landedPence?: number; /** Packed weight of ONE unit in grams, from a real scale. Never estimated; international delivery needs it. */ weightG?: number };

export function readCommercial(metadata: unknown): Commercial {
  const c = (metadata as { commercial?: unknown } | null | undefined)?.commercial;
  if (!c || typeof c !== "object") return {};
  const o = c as Record<string, unknown>;
  const out: Commercial = {};
  if (typeof o.supplier === "string" && o.supplier) out.supplier = o.supplier.slice(0, 120);
  if (typeof o.supplierNote === "string" && o.supplierNote) out.supplierNote = o.supplierNote.slice(0, 500);
  for (const k of ["wholesalePence", "landedPence"] as const) if (typeof o[k] === "number" && Number.isInteger(o[k]) && (o[k] as number) >= 0) out[k] = o[k] as number;
  if (typeof o.weightG === "number" && Number.isInteger(o.weightG) && o.weightG > 0 && o.weightG <= 5000) out.weightG = o.weightG;
  return out;
}

type CParsed = { ok: true; value: Commercial } | { ok: false; error: string };
/** Money arrives as pounds text ("12.50") or null/"" to clear; it is stored as whole pence. */
export function parseCommercialPatch(b: unknown, current: Commercial = {}): CParsed {
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid supplier details." };
  const o = b as Record<string, unknown>;
  const next: Commercial = { ...current };
  const text = (k: "supplier" | "supplierNote", max: number): string | null => {
    if (o[k] === undefined) return null;
    if (o[k] === null || o[k] === "") { delete next[k]; return null; }
    if (typeof o[k] !== "string" || (o[k] as string).length > max) return `${k === "supplier" ? "Supplier" : "Supplier note"} must be text of ${max} characters or fewer.`;
    next[k] = (o[k] as string).trim(); return null;
  };
  const money = (k: "wholesalePounds" | "landedPounds", to: "wholesalePence" | "landedPence"): string | null => {
    if (o[k] === undefined) return null;
    if (o[k] === null || o[k] === "") { delete next[to]; return null; }
    const n = typeof o[k] === "number" ? (o[k] as number) : Number(String(o[k]).replace(/[£,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return "Prices must be a number of pounds, for example 12.50.";
    next[to] = Math.round(n * 100); return null;
  };
  const weight = (): string | null => {
    if (o.weightG === undefined) return null;
    if (o.weightG === null || o.weightG === "") { delete next.weightG; return null; }
    const n = Number(o.weightG);
    if (!Number.isInteger(n) || n < 1 || n > 5000) return "Weight must be whole grams from 1 to 5000, from a real scale.";
    next.weightG = n; return null;
  };
  const err = weight() ?? text("supplier", 120) ?? text("supplierNote", 500) ?? money("wholesalePounds", "wholesalePence") ?? money("landedPounds", "landedPence");
  return err ? { ok: false, error: err } : { ok: true, value: next };
}

/** Margin on what the founder entered, as a percentage of the selling price. Null when a figure is missing (never guessed). */
export function margins(retailPence: number | null, c: Commercial): { retail: number | null; wholesale: number | null } {
  const pct = (sell: number | null | undefined, cost: number | undefined) => (sell && sell > 0 && cost !== undefined ? Math.round(((sell - cost) / sell) * 1000) / 10 : null);
  return { retail: pct(retailPence, c.landedPence), wholesale: pct(c.wholesalePence, c.landedPence) };
}
