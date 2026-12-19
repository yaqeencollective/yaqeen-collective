/** Validation for admin writes. Pure. Every function returns a clean database row or an error string; nothing is trusted from the browser. */
import type { LaunchStage } from "./launch";

type Obj = Record<string, unknown>;
export type Parsed<T> = { ok: true; row: T } | { ok: false; error: string };

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const intOrNull = (v: unknown, max: number): number | null | "bad" => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= max ? n : "bad"; };
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const STAGES: LaunchStage[] = ["researching", "quoted", "sample_ordered", "approved", "ordered", "in_transit", "received", "dropped"];
const HANDLE = /^[a-z0-9][a-z0-9-]{0,100}$/;
const MAX_PENCE = 5_000_000;

export function parseLaunchItem(b: unknown): Parsed<Obj> {
  if (!isObj(b) || typeof b.productHandle !== "string" || !HANDLE.test(b.productHandle)) return { ok: false, error: "Choose a product." };
  const stage = STAGES.find((s) => s === b.stage);
  if (!stage) return { ok: false, error: "Unknown stage." };
  const nums: Record<string, [unknown, number]> = { unit_cost_pence: [b.unitCostPence, MAX_PENCE], shipping_per_unit_pence: [b.shippingPerUnitPence ?? 0, MAX_PENCE], duty_per_unit_pence: [b.dutyPerUnitPence ?? 0, MAX_PENCE], other_per_unit_pence: [b.otherPerUnitPence ?? 0, MAX_PENCE], supplier_vat_per_unit_pence: [b.supplierVatPerUnitPence ?? 0, MAX_PENCE], import_vat_per_unit_pence: [b.importVatPerUnitPence ?? 0, MAX_PENCE], proposed_retail_pence: [b.proposedRetailPence, MAX_PENCE], moq: [b.moq, 100_000], planned_order_qty: [b.plannedOrderQty ?? 0, 100_000], incoming_qty: [b.incomingQty ?? 0, 100_000] };
  const row: Obj = { product_handle: b.productHandle, stage, supplier_name: text(b.supplierName, 120), supplier_contact: text(b.supplierContact, 200), supplier_url: text(b.supplierUrl, 300), quote_notes: text(b.quoteNotes, 2000), quote_date: date(b.quoteDate), incoming_eta: date(b.incomingEta), notes: text(b.notes, 2000), updated_at: new Date().toISOString() };
  for (const [k, [v, max]] of Object.entries(nums)) {
    const n = intOrNull(v, max);
    if (n === "bad") return { ok: false, error: `${k.replace(/_/g, " ")} must be a whole number of pence or units, zero or more.` };
    row[k] = n;
  }
  if (typeof row.supplier_url === "string" && !/^https?:\/\//i.test(row.supplier_url)) return { ok: false, error: "Supplier link must start with http:// or https://." };
  for (const k of ["shipping_per_unit_pence", "duty_per_unit_pence", "other_per_unit_pence", "supplier_vat_per_unit_pence", "import_vat_per_unit_pence", "planned_order_qty", "incoming_qty"]) if (row[k] === null) row[k] = 0;
  return { ok: true, row };
}

export function parseLaunchSettings(b: unknown): Parsed<Obj> {
  if (!isObj(b)) return { ok: false, error: "Invalid settings." };
  const f = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
  const row = { id: true, budget_pence: f(b.budgetPence, 0, 100_000_000), payment_fee_bps: f(b.paymentFeeBps, 0, 2000), payment_fee_fixed_pence: f(b.paymentFeeFixedPence, 0, 500), packaging_per_order_pence: f(b.packagingPerOrderPence, 0, 5000), postage_per_order_pence: f(b.postagePerOrderPence, 0, 5000), waitlist_conversion_pct: f(b.waitlistConversionPct, 0, 100) };
  const bad = Object.entries(row).find(([, v]) => v === null);
  return bad ? { ok: false, error: `Check ${bad[0].replace(/_/g, " ")}.` } : { ok: true, row };
}

export function parseProductPatch(b: unknown): Parsed<{ handle: string; patch: Obj }> {
  if (!isObj(b) || typeof b.handle !== "string" || !HANDLE.test(b.handle)) return { ok: false, error: "Choose a product." };
  const patch: Obj = {};
  if (b.lifecycle !== undefined) { if (!["concept", "coming_soon", "launching_soon", "live"].includes(String(b.lifecycle))) return { ok: false, error: "Unknown lifecycle." }; patch.lifecycle = b.lifecycle; }
  for (const [k, col] of [["purchasable", "purchasable"], ["preorderEnabled", "preorder_enabled"]] as const) if (b[k] !== undefined) { if (typeof b[k] !== "boolean") return { ok: false, error: `${k} must be true or false.` }; patch[col] = b[k]; }
  if (b.lowStockThreshold !== undefined) { const n = Number(b.lowStockThreshold); if (!Number.isInteger(n) || n < 0 || n > 1000) return { ok: false, error: "Low stock threshold must be 0 to 1000." }; patch.low_stock_threshold = n; }
  if (!Object.keys(patch).length) return { ok: false, error: "Nothing to change." };
  // A product cannot be made purchasable or pre-orderable while it has not launched: switching it live is a separate, explicit step.
  if ((patch.purchasable === true || patch.preorder_enabled === true) && patch.lifecycle !== undefined && patch.lifecycle !== "live") return { ok: false, error: "Only a live product can be purchasable or pre-orderable." };
  return { ok: true, row: { handle: b.handle, patch } };
}

export function parseGiftBox(b: unknown): Parsed<Obj> {
  if (!isObj(b) || typeof b.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(b.id)) return { ok: false, error: "Box id must be lowercase letters, numbers and hyphens." };
  const title = text(b.title, 80); if (!title) return { ok: false, error: "Give the box a name." };
  const cap = Number(b.capacityUnits); if (!Number.isInteger(cap) || cap < 1 || cap > 200) return { ok: false, error: "Capacity must be 1 to 200." };
  const price = Number(b.pricePence ?? 0); if (!Number.isInteger(price) || price < 0 || price > 50_000) return { ok: false, error: "Box price must be 0 to £500." };
  const max = b.maxItems == null || b.maxItems === "" ? null : Number(b.maxItems); if (max !== null && (!Number.isInteger(max) || max < 1 || max > 50)) return { ok: false, error: "Max pieces must be 1 to 50." };
  return { ok: true, row: { id: b.id, title, blurb: text(b.blurb, 160), price_pence: price, capacity_units: cap, max_items: max, purchasable: b.purchasable === true, measured: b.measured === true, dimensions: text(b.dimensions, 80), position: Number.isInteger(Number(b.position)) ? Number(b.position) : 0, active: b.active !== false } };
}

export function parseGiftSettings(b: unknown): Parsed<Obj> {
  if (!isObj(b)) return { ok: false, error: "Invalid settings." };
  const row: Obj = { id: true };
  if (b.purchasingEnabled !== undefined) { if (typeof b.purchasingEnabled !== "boolean") return { ok: false, error: "purchasingEnabled must be true or false." }; row.purchasing_enabled = b.purchasingEnabled; }
  if (b.messageMax !== undefined) { const n = Number(b.messageMax); if (!Number.isInteger(n) || n < 40 || n > 600) return { ok: false, error: "Message length must be 40 to 600." }; row.message_max = n; }
  if (b.tiers !== undefined) {
    if (!Array.isArray(b.tiers) || b.tiers.length > 6) return { ok: false, error: "Up to 6 bundle tiers." };
    const tiers = b.tiers.map((t) => ({ minItems: Number((t as Obj)?.minItems), percent: Number((t as Obj)?.percent) }));
    if (tiers.some((t) => !Number.isInteger(t.minItems) || t.minItems < 2 || t.minItems > 50 || !Number.isFinite(t.percent) || t.percent <= 0 || t.percent > 40)) return { ok: false, error: "Each tier needs 2 or more pieces and a saving of 1 to 40%." };
    row.tiers = tiers;
  }
  return Object.keys(row).length > 1 ? { ok: true, row } : { ok: false, error: "Nothing to change." };
}

export function parseGiftPreset(b: unknown): Parsed<Obj> {
  if (!isObj(b) || typeof b.key !== "string" || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(b.key)) return { ok: false, error: "Preset key must be lowercase letters, numbers and hyphens." };
  const title = text(b.title, 80); if (!title) return { ok: false, error: "Give the preset a name." };
  if (typeof b.boxId !== "string" || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(b.boxId)) return { ok: false, error: "Choose a box." };
  const audience = ["men", "women", "couples"].find((a) => a === b.audience); if (!audience) return { ok: false, error: "Choose men, women or couples." };
  const status = ["live", "coming_soon"].find((s) => s === b.status); if (!status) return { ok: false, error: "Choose live or coming soon." };
  const items = Array.isArray(b.items) ? b.items.slice(0, 12) : null; if (!items) return { ok: false, error: "Items must be a list." };
  const CATS = ["quran", "prayer_mat", "kufi", "shemagh", "thobe", "djellaba", "hijab", "abaya"];
  const clean = [];
  for (const it of items) {
    if (!isObj(it) || !CATS.includes(String(it.category))) return { ok: false, error: "Each item needs a category." };
    const o: Obj = { category: it.category };
    if (typeof it.productHandle === "string" && HANDLE.test(it.productHandle)) o.productHandle = it.productHandle;
    if (isObj(it.options)) o.options = Object.fromEntries(Object.entries(it.options).filter(([, v]) => typeof v === "string").slice(0, 4).map(([k, v]) => [k.slice(0, 30), String(v).slice(0, 40)]));
    const q = Number(it.quantity ?? 1); if (!Number.isInteger(q) || q < 1 || q > 4) return { ok: false, error: "Quantity must be 1 to 4." }; o.quantity = q;
    clean.push(o);
  }
  return { ok: true, row: { key: b.key, title, blurb: text(b.blurb, 160), audience, status, box_id: b.boxId, items: clean, sort: Number.isInteger(Number(b.sort)) ? Number(b.sort) : 100, updated_at: new Date().toISOString() } };
}
