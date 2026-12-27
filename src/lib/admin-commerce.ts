/** Validation for the founder dashboard's commerce writes (orders, stock, catalogue, media, settings, people). Pure; nothing is trusted from the browser. */
import { parseIntlConfig } from "./intl-shipping";
import { parseCampaignSettings } from "./campaign";
import { parseShippingConfig } from "./shipping-config";
import type { Parsed } from "./admin-validate";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HANDLE = /^[a-z0-9][a-z0-9-]{0,100}$/;
const SKU = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

/** Tracking links must be https: they are sent to customers in an email. */
const httpsUrl = (v: unknown) => { const s = text(v, 400); if (!s) return null; try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : "bad"; } catch { return "bad"; } };

export function parseOrderAction(b: unknown): Parsed<{ id: string; action: "fulfil" | "note" | "clear_review" | "resend_confirmation" | "shipping_cost"; actualPence?: number | null; status?: string; carrier?: string | null; number?: string | null; url?: string | null; note?: string | null; notify?: boolean }> {
  if (!isObj(b) || typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose an order." };
  const action = (["fulfil", "note", "clear_review", "resend_confirmation", "shipping_cost"] as const).find((a) => a === b.action);
  if (!action) return { ok: false, error: "Unknown action." };
  if (action === "fulfil") {
    const status = ["unfulfilled", "packed", "shipped", "delivered", "cancelled"].find((s) => s === b.status);
    if (!status) return { ok: false, error: "Unknown fulfilment status." };
    const url = httpsUrl(b.trackingUrl);
    if (url === "bad") return { ok: false, error: "The tracking link must start with https://." };
    return { ok: true, row: { id: b.id, action, status, carrier: text(b.carrier, 60), number: text(b.trackingNumber, 80), url, notify: b.notify !== false } };
  }
  if (action === "shipping_cost") {
    if (b.actualPounds === null || b.actualPounds === "") return { ok: true, row: { id: b.id, action, actualPence: null, note: text(b.note, 200) } };
    const n = Number(String(b.actualPounds).replace(/[£,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0 || n > 1000 || Math.round(n * 100) !== n * 100) return { ok: false, error: "Enter the postage you paid in pounds and pence, for example 7.85." };
    return { ok: true, row: { id: b.id, action, actualPence: Math.round(n * 100), note: text(b.note, 200) } };
  }
  if (action === "note") return { ok: true, row: { id: b.id, action, note: typeof b.note === "string" ? b.note.slice(0, 2000) : "" } };
  return { ok: true, row: { id: b.id, action } };
}

export const ADJUST_REASONS = ["received", "correction", "count", "damaged", "returned", "other"] as const;
export function parseInventoryOp(b: unknown): Parsed<Obj> {
  if (!isObj(b)) return { ok: false, error: "Invalid request." };
  if (b.op === "adjust") {
    if (typeof b.variantId !== "string" || !UUID.test(b.variantId)) return { ok: false, error: "Choose a variant." };
    const mode = ["set", "delta", "untrack"].find((m) => m === b.mode); if (!mode) return { ok: false, error: "Choose set, change or untrack." };
    const reason = ADJUST_REASONS.find((r) => r === b.reason); if (!reason) return { ok: false, error: "Choose a reason." };
    let value: number | null = null;
    if (mode !== "untrack") { value = Number(b.value); if (!Number.isInteger(value) || Math.abs(value) > 100_000 || (mode === "set" && value < 0)) return { ok: false, error: "Enter a whole number of units." }; }
    return { ok: true, row: { op: "adjust", variantId: b.variantId, mode, value, reason, note: text(b.note, 200) } };
  }
  if (b.op === "bulk") {
    // Several variants at once (stock count, CSV import). Each row is applied on its own through the atomic database function.
    if (!Array.isArray(b.rows) || b.rows.length === 0 || b.rows.length > 500) return { ok: false, error: "Choose between 1 and 500 variants." };
    const seen = new Set<string>();
    const rows: { variantId: string; count: number | null; sku: string | null }[] = [];
    for (const r of b.rows as unknown[]) {
      if (!isObj(r) || typeof r.variantId !== "string" || !UUID.test(r.variantId)) return { ok: false, error: "A row has no valid variant." };
      if (seen.has(r.variantId)) return { ok: false, error: "A variant appears twice." };
      seen.add(r.variantId);
      let count: number | null = null;
      if (r.count !== undefined && r.count !== null) { count = Number(r.count); if (!Number.isInteger(count) || count < 0 || count > 100_000) return { ok: false, error: "Counts must be whole numbers from 0 to 100,000." }; }
      let sku: string | null = null;
      if (r.sku !== undefined && r.sku !== null && r.sku !== "") { if (typeof r.sku !== "string" || !SKU.test(r.sku.trim())) return { ok: false, error: "A SKU may use letters, digits, dots, dashes and underscores (up to 40)." }; sku = r.sku.trim(); }
      if (count === null && sku === null) return { ok: false, error: "A row has nothing to change." };
      rows.push({ variantId: r.variantId, count, sku });
    }
    return { ok: true, row: { op: "bulk", rows } };
  }
  if (b.op === "incoming") {
    if (typeof b.variantId !== "string" || !UUID.test(b.variantId)) return { ok: false, error: "Choose a variant." };
    const q = Number(b.quantity); if (!Number.isInteger(q) || q < 1 || q > 100_000) return { ok: false, error: "Quantity must be 1 to 100,000." };
    const eta = typeof b.eta === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.eta) ? b.eta : null;
    return { ok: true, row: { op: "incoming", variantId: b.variantId, quantity: q, eta, supplier: text(b.supplier, 120), reference: text(b.reference, 120), notes: text(b.notes, 500) } };
  }
  if (b.op === "receive" || b.op === "cancel_incoming") {
    if (typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose a shipment." };
    const q = b.quantity == null || b.quantity === "" ? null : Number(b.quantity);
    if (q !== null && (!Number.isInteger(q) || q < 1 || q > 100_000)) return { ok: false, error: "Quantity must be 1 to 100,000." };
    return { ok: true, row: { op: b.op, id: b.id, quantity: q } };
  }
  return { ok: false, error: "Unknown operation." };
}

export function parseProductEdit(b: unknown): Parsed<{ handle: string; patch: Obj; variants: { id: string; patch: Obj }[] }> {
  if (!isObj(b) || typeof b.handle !== "string" || !HANDLE.test(b.handle)) return { ok: false, error: "Choose a product." };
  const patch: Obj = {};
  if (b.title !== undefined) { const t = text(b.title, 120); if (!t) return { ok: false, error: "A product needs a title." }; patch.title = t; }
  for (const [k, max] of [["subtitle", 120], ["summary", 600], ["body", 6000]] as const) if (b[k] !== undefined) patch[k] = text(b[k], max);
  if (b.status !== undefined) { if (!["draft", "active", "archived"].includes(String(b.status))) return { ok: false, error: "Status must be draft, active or archived." }; patch.status = b.status; }
  if (b.featured !== undefined) { if (typeof b.featured !== "boolean") return { ok: false, error: "Featured must be true or false." }; patch.featured = b.featured; }
  const variants: { id: string; patch: Obj }[] = [];
  if (b.variants !== undefined) {
    if (!Array.isArray(b.variants) || b.variants.length > 60) return { ok: false, error: "Too many variants." };
    for (const v of b.variants) {
      if (!isObj(v) || typeof v.id !== "string" || !UUID.test(v.id)) return { ok: false, error: "Unknown variant." };
      const vp: Obj = {};
      if (v.price !== undefined) { const n = Number(v.price); if (!Number.isFinite(n) || n < 0.01 || n > 10_000 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return { ok: false, error: "Price must be between £0.01 and £10,000, in pence." }; vp.price_amount = Math.round(n * 100) / 100; }
      if (v.sku !== undefined) { const s = typeof v.sku === "string" ? v.sku.trim() : ""; if (s && !SKU.test(s)) return { ok: false, error: "SKU: letters, numbers, dot, dash and underscore only (40 max)." }; vp.sku = s || null; }
      if (v.compareAtPrice !== undefined) { if (v.compareAtPrice === null || v.compareAtPrice === "") vp.compare_at_price = null; else { const n = Number(v.compareAtPrice); if (!Number.isFinite(n) || n < 0.01 || n > 10_000) return { ok: false, error: "Compare-at price is not valid." }; vp.compare_at_price = Math.round(n * 100) / 100; } }
      if (Object.keys(vp).length) variants.push({ id: v.id, patch: vp });
    }
  }
  if (!Object.keys(patch).length && !variants.length) return { ok: false, error: "Nothing to change." };
  return { ok: true, row: { handle: b.handle, patch, variants } };
}

export const IMAGE_ROLES = ["front", "back", "detail", "worn", "flat", "lifestyle", "film"] as const;
export function parseMediaPatch(b: unknown): Parsed<{ id: string; patch: Obj }> {
  if (!isObj(b) || typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose an image." };
  const patch: Obj = {};
  if (b.role !== undefined) { const r = IMAGE_ROLES.find((x) => x === b.role); if (!r) return { ok: false, error: "Unknown role." }; patch.role = r; }
  if (b.alt !== undefined) patch.alt = text(b.alt, 200);
  if (b.position !== undefined) { const n = Number(b.position); if (!Number.isInteger(n) || n < 0 || n > 999) return { ok: false, error: "Position must be 0 to 999." }; patch.position = n; }
  return Object.keys(patch).length ? { ok: true, row: { id: b.id, patch } } : { ok: false, error: "Nothing to change." };
}

/** Uploaded files are checked by type and size, never by file name. */
export const UPLOAD_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
/** Direct-to-storage uploads (the browser sends the file straight to Supabase, so the Vercel 4.5 MB request limit never applies). */
export const DIRECT_UPLOAD_MAX_BYTES = 25 * 1024 * 1024;
const MEDIA_PATH = /^[a-z0-9][a-z0-9-]{0,100}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export function parseMediaSign(b: unknown): Parsed<{ handle: string; contentType: string; ext: string }> {
  if (!isObj(b) || typeof b.handle !== "string" || !HANDLE.test(b.handle)) return { ok: false, error: "Choose a product." };
  const ext = typeof b.contentType === "string" ? UPLOAD_TYPES[b.contentType] : undefined;
  if (!ext || typeof b.contentType !== "string") return { ok: false, error: "Upload a JPEG, PNG or WebP image." };
  const size = Number(b.size);
  if (!Number.isFinite(size) || size <= 0 || size > DIRECT_UPLOAD_MAX_BYTES) return { ok: false, error: "Images must be under 25 MB." };
  return { ok: true, row: { handle: b.handle, contentType: b.contentType, ext } };
}
export function parseMediaFinalize(b: unknown): Parsed<{ handle: string; path: string; role: string | null; alt: string | null; replaceId: string | null }> {
  if (!isObj(b) || typeof b.handle !== "string" || !HANDLE.test(b.handle)) return { ok: false, error: "Choose a product." };
  if (typeof b.path !== "string" || !MEDIA_PATH.test(b.path) || !b.path.startsWith(`${b.handle}/`)) return { ok: false, error: "That upload does not belong to this product." };
  let role: string | null = null;
  if (b.role !== undefined && b.role !== null && b.role !== "") { const r = IMAGE_ROLES.find((x) => x === b.role); if (!r) return { ok: false, error: "Unknown role." }; role = r; }
  let replaceId: string | null = null;
  if (b.replaceId !== undefined && b.replaceId !== null && b.replaceId !== "") { if (typeof b.replaceId !== "string" || !UUID.test(b.replaceId)) return { ok: false, error: "Choose the image to replace." }; replaceId = b.replaceId; }
  return { ok: true, row: { handle: b.handle, path: b.path, role, alt: text(b.alt ?? "", 200), replaceId } };
}
export function sniffImage(buf: Uint8Array): string | null {
  const b = buf;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

const ANN_HREF = /^(\/[A-Za-z0-9/_\-?=&#.]*|https:\/\/[^\s]+)$/;
export function parseSettings(b: unknown): Parsed<{ key: string; value: unknown }> {
  if (!isObj(b)) return { ok: false, error: "Invalid request." };
  if (b.key === "config.shipping") {
    const p = parseShippingConfig(b.value);
    return p.ok ? { ok: true, row: { key: "config.shipping", value: p.value } } : { ok: false, error: p.error };
  }
  if (b.key === "config.campaigns") {
    const p = parseCampaignSettings(b.value);
    return p.ok ? { ok: true, row: { key: "config.campaigns", value: p.value } } : { ok: false, error: p.error };
  }
  if (b.key === "config.shipping_intl") {
    const p = parseIntlConfig(b.value);
    return p.ok ? { ok: true, row: { key: "config.shipping_intl", value: p.value } } : { ok: false, error: p.error };
  }
  if (b.key === "config.announcement") {
    const v = isObj(b.value) ? b.value : null; if (!v) return { ok: false, error: "Invalid announcement." };
    const enabled = v.enabled === true; const t = text(v.text, 140);
    if (enabled && !t) return { ok: false, error: "An announcement needs text before it can be switched on." };
    const href = typeof v.href === "string" && v.href.trim() ? v.href.trim() : null;
    if (href && !ANN_HREF.test(href)) return { ok: false, error: "The link must be a page on this site (start with /) or an https:// address." };
    return { ok: true, row: { key: "config.announcement", value: { enabled, text: t ?? "", ...(href ? { href } : {}) } } };
  }
  return { ok: false, error: "That setting cannot be changed here." };
}

export function parseStatusPatch(kind: "message" | "wholesale" | "review" | "subscriber", b: unknown): Parsed<{ id: string; status: string; notes?: string | null }> {
  if (!isObj(b) || typeof b.id !== "string" || !UUID.test(b.id)) return { ok: false, error: "Choose a record." };
  const allowed = { message: ["new", "answered", "archived"], wholesale: ["new", "contacted", "quoted", "won", "lost", "archived"], review: ["pending", "approved", "hidden"], subscriber: ["unsubscribed"] }[kind];
  const status = allowed.find((s) => s === b.status); if (!status) return { ok: false, error: "Unknown status." };
  return { ok: true, row: { id: b.id, status, notes: b.notes === undefined ? undefined : text(b.notes, 2000) } };
}
