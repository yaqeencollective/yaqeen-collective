/**
 * Winter Collection purchasing plan (pure). Keeps four things apart so nothing is counted twice:
 *   modelling samples (personal use, photography, never sellable), customer units planned / ordered / physically received,
 *   pre-order allocations (held or paid) and free-registration demand (never a purchasing commitment).
 * Founder-editable in Admin > Winter Drop (site_content key `config.winter_inventory`). Nothing here creates stock records: a unit counts as sellable stock
 * only after the founder marks it physically received.
 */
export type ColourPlan = { modelling: number; customerPlanned: number; customerOrdered: number; customerReceived: number };
export type InventoryPlan = { colours: Record<string, ColourPlan>; supplierCapacityNote: string };
export const DEFAULT_PLAN: InventoryPlan = {
  supplierCapacityNote: "",
  colours: { Black: { modelling: 1, customerPlanned: 6, customerOrdered: 0, customerReceived: 0 }, "Charcoal grey": { modelling: 1, customerPlanned: 2, customerOrdered: 0, customerReceived: 0 }, Navy: { modelling: 1, customerPlanned: 2, customerOrdered: 0, customerReceived: 0 } },
};
export function parsePlan(raw: unknown): { ok: true; value: InventoryPlan } | { ok: false; error: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as { colours?: Record<string, Record<string, unknown>>; supplierCapacityNote?: unknown };
  if (!o.colours || typeof o.colours !== "object") return { ok: false, error: "Missing colours." };
  const out: InventoryPlan = { supplierCapacityNote: String(o.supplierCapacityNote ?? "").slice(0, 300), colours: {} };
  for (const [name, v] of Object.entries(o.colours)) {
    const f = (k: string) => { const n = Number(v?.[k] ?? 0); return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : NaN; };
    const p = { modelling: f("modelling"), customerPlanned: f("customerPlanned"), customerOrdered: f("customerOrdered"), customerReceived: f("customerReceived") };
    if (Object.values(p).some(Number.isNaN)) return { ok: false, error: `${name}: quantities are whole numbers from 0 to 1000.` };
    if (p.customerReceived > p.customerOrdered && p.customerOrdered > 0) return { ok: false, error: `${name}: more received than ordered.` };
    out.colours[name.slice(0, 30)] = p;
  }
  return { ok: true, value: out };
}
export type PlanRow = { colour: string; modelling: number; planned: number; ordered: number; received: number; allocated: number; registrations: number; strongIntent: number; coverage: number; additionalNeeded: number; sellableNow: number };
/** allocated = pre-orders held or paid for this colour. Additional units needed = allocations beyond what is planned or ordered (whichever is larger). Registrations inform, never commit. */
export function purchasingPlan(plan: InventoryPlan, allocatedByColour: Record<string, number>, regByColour: Record<string, number>, strongByColour: Record<string, number>): PlanRow[] {
  return Object.entries(plan.colours).map(([colour, p]) => {
    const allocated = allocatedByColour[colour] ?? 0; const coverage = Math.max(p.customerPlanned, p.customerOrdered);
    return { colour, modelling: p.modelling, planned: p.customerPlanned, ordered: p.customerOrdered, received: p.customerReceived, allocated, registrations: regByColour[colour] ?? 0, strongIntent: strongByColour[colour] ?? 0, coverage, additionalNeeded: Math.max(0, allocated - coverage), sellableNow: Math.max(0, p.customerReceived - allocated) };
  });
}
export function supplierSheetCsv(rows: PlanRow[], bySize: Record<string, Record<string, number>>): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["Colour", "Size", "Pre-orders held or paid", "Colour: modelling samples", "Colour: customer units planned", "Colour: additional needed beyond plan"].map(cell).join(",")];
  for (const r of rows) for (const [size, n] of Object.entries(bySize[r.colour] ?? {})) lines.push([r.colour, size, n, r.modelling, r.planned, r.additionalNeeded].map(cell).join(","));
  if (lines.length === 1) for (const r of rows) lines.push([r.colour, "all sizes", 0, r.modelling, r.planned, r.additionalNeeded].map(cell).join(","));
  return lines.join("\n") + "\n";
}

/** Which of the plan's colours a catalogue variant title belongs to ("Obsidian Black / M" is Black). */
export const planColour = (title: string): string | null => { const t = title.toLowerCase(); return /navy|blue/.test(t) ? "Navy" : /grey|gray|charcoal/.test(t) ? "Charcoal grey" : /black|obsidian/.test(t) ? "Black" : null; };
export const variantSize = (title: string): string => title.split("/").pop()?.trim().toUpperCase() ?? "";
