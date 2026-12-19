/**
 * Gift box engine: pure functions shared by the configurator (browser) and the server. The server is the authority:
 * the browser sends variant ids, quantities, the box id and a message, never prices, and everything below is recomputed.
 */
import type { Product, ProductVariant } from "../commerce/types";
import { variantAvailability, type Availability } from "../availability";
import type { GiftBox, GiftConfig, GiftPreset, Selection, SelectionItem } from "./types";

export const MAX_BUNDLE_LINES = 12;
const pence = (m: string) => Math.round(Number(m) * 100);

export type ResolvedLine = {
  variantId: string;
  productHandle: string;
  title: string;
  variantTitle: string;
  category: string;
  quantity: number;
  unitPence: number;
  packUnits: number;
  availability: Availability;
  provisional: boolean;
  image?: string;
};

export type Evaluation = {
  /** Structurally sound (known box and parts, fits, within limits). Independent of availability. */
  valid: boolean;
  errors: string[];
  lines: ResolvedLine[];
  box?: GiftBox;
  capacity: { used: number; max: number; fits: boolean };
  pricing: {
    componentsPence: number;
    discountPercent: number;
    /** Saving against buying the same pieces separately. Zero unless a bundle tier is configured. */
    savingPence: number;
    boxPence: number;
    totalPence: number;
    /** Any part is priced provisionally (upcoming product). */
    provisional: boolean;
  };
  /** Parts that cannot be bought today (upcoming, sold out, short of stock). */
  blockers: { variantId: string; title: string; reason: string }[];
  /** Everything needed to put this box in a bag. Requires the master switch, the box switch and every part purchasable. */
  canAddToBag: boolean;
  message: string;
};

export function cleanMessage(raw: unknown, max: number): { text: string; error?: string } {
  if (raw == null || raw === "") return { text: "" };
  if (typeof raw !== "string") return { text: "", error: "The gift message must be text." };
  // Collapse control characters; keep newlines as single spaces so a message cannot break a label or an email.
  const text = raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  if (text.length > max) return { text: text.slice(0, max), error: `Keep the gift message to ${max} characters.` };
  return { text };
}

export function discountPercent(config: GiftConfig, itemCount: number): number {
  return config.tiers.filter((t) => itemCount >= t.minItems).reduce((best, t) => Math.max(best, t.percent), 0);
}

function indexVariants(products: Product[]) {
  const m = new Map<string, { product: Product; variant: ProductVariant }>();
  for (const product of products) for (const variant of product.variants) m.set(variant.id, { product, variant });
  return m;
}

/** "Masri Banded Kufi, White": the colour is added when the product is a colour-per-product design and the title does not already say it. */
export function pieceLabel(product: Product, variant: ProductVariant): string {
  if (product.options.some((o) => /^colou?r$/i.test(o.name))) return product.title;
  const c = colourOf(product, variant);
  return c && !product.title.toLowerCase().includes(c.toLowerCase()) ? `${product.title}, ${c}` : product.title;
}

export function evaluateSelection(sel: unknown, products: Product[], config: GiftConfig): Evaluation {
  const errors: string[] = [];
  const empty = (): Evaluation => ({
    valid: false, errors, lines: [], capacity: { used: 0, max: 0, fits: true },
    pricing: { componentsPence: 0, discountPercent: 0, savingPence: 0, boxPence: 0, totalPence: 0, provisional: false },
    blockers: [], canAddToBag: false, message: "",
  });

  const s = sel as Partial<Selection> | null;
  if (!s || typeof s !== "object") { errors.push("Choose a gift box and what goes in it."); return empty(); }
  const box = config.boxes.find((b) => b.id === s.boxId);
  if (!box) errors.push("Choose a gift box.");
  const rawItems = Array.isArray(s.items) ? s.items : [];
  if (rawItems.length > MAX_BUNDLE_LINES) errors.push("That is more pieces than a gift box can hold.");

  const index = indexVariants(products);
  const merged = new Map<string, number>();
  for (const it of rawItems.slice(0, MAX_BUNDLE_LINES) as Partial<SelectionItem>[]) {
    const id = typeof it?.variantId === "string" ? it.variantId : "";
    const q = Number(it?.quantity);
    if (!index.has(id)) { errors.push("One of the chosen pieces is no longer available."); continue; }
    if (!Number.isInteger(q) || q < 1 || q > 10) { errors.push("Invalid quantity."); continue; }
    merged.set(id, (merged.get(id) ?? 0) + q);
  }

  const lines: ResolvedLine[] = [];
  const perCategory = new Map<string, number>();
  for (const [variantId, quantity] of merged) {
    const { product, variant } = index.get(variantId)!;
    const cat = product.giftCategory;
    const rule = config.categories.find((c) => c.category === cat);
    if (!cat || !rule) { errors.push(`${product.title} cannot go in a gift box.`); continue; }
    if (!product.packUnits || product.packUnits <= 0) { errors.push(`${product.title} has no packing size yet.`); continue; }
    perCategory.set(cat, (perCategory.get(cat) ?? 0) + quantity);
    lines.push({
      variantId, productHandle: product.handle, title: pieceLabel(product, variant), variantTitle: variant.title, category: cat, quantity,
      unitPence: pence(variant.price.amount), packUnits: product.packUnits, availability: variantAvailability(product, variant),
      provisional: Boolean(product.provisionalPrice) || product.lifecycle === "coming_soon" || product.lifecycle === "launching_soon" || product.lifecycle === "concept",
      image: (variant.image ?? product.images[0])?.url,
    });
  }
  for (const [cat, n] of perCategory) {
    const rule = config.categories.find((c) => c.category === cat)!;
    if (n > rule.max) errors.push(rule.max === 1 ? `A box holds one ${rule.label.toLowerCase()}.` : `A box holds up to ${rule.max} ${rule.label.toLowerCase()}.`);
  }
  if (!lines.length && !errors.length) errors.push("Add at least one piece to your gift box.");

  const used = lines.reduce((n, l) => n + l.packUnits * l.quantity, 0);
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const max = box?.capacityUnits ?? 0;
  let fits = true;
  if (box) {
    if (used > max) { fits = false; errors.push(`That does not fit in the ${box.title}. Choose a larger box or remove a piece.`); }
    if (box.maxItems && count > box.maxItems) { fits = false; errors.push(`The ${box.title} holds up to ${box.maxItems} pieces.`); }
  }

  const msg = cleanMessage(s.message, config.messageMax);
  if (msg.error) errors.push(msg.error);

  const componentsPence = lines.reduce((n, l) => n + l.unitPence * l.quantity, 0);
  const percent = discountPercent(config, count);
  const savingPence = Math.round((componentsPence * percent) / 100);
  const boxPence = box?.pricePence ?? 0;

  const blockers: Evaluation["blockers"] = [];
  for (const l of lines) if (!l.availability.canPurchase) blockers.push({ variantId: l.variantId, title: `${l.title}${l.variantTitle !== "Default" ? ` (${l.variantTitle})` : ""}`, reason: l.availability.label });

  const valid = errors.length === 0;
  return {
    valid, errors, lines, box, capacity: { used, max, fits }, message: msg.text, blockers,
    pricing: { componentsPence, discountPercent: percent, savingPence, boxPence, totalPence: componentsPence - savingPence + boxPence, provisional: lines.some((l) => l.provisional) },
    canAddToBag: valid && blockers.length === 0 && config.purchasingEnabled === true && box?.purchasable === true,
  };
}

/** Demand on shared SKUs: the same variant counts once whether it is bagged alone or inside any number of boxes. */
export function bundleDemand(ev: Pick<Evaluation, "lines" | "box">, copies = 1): Map<string, number> {
  const d = new Map<string, number>();
  for (const l of ev.lines) d.set(l.variantId, (d.get(l.variantId) ?? 0) + l.quantity * copies);
  if (ev.box?.stockVariantId) d.set(ev.box.stockVariantId, (d.get(ev.box.stockVariantId) ?? 0) + copies);
  return d;
}

export function mergeDemand(...parts: Map<string, number>[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of parts) for (const [k, v] of p) out.set(k, (out.get(k) ?? 0) + v);
  return out;
}

export type Shortfall = { variantId: string; title: string; wanted: number; available: number; reason: string };

/** Checks merged demand against availability and tracked stock. Untracked live stock is treated as available. */
export function stockShortfalls(demand: Map<string, number>, products: Product[]): Shortfall[] {
  const index = indexVariants(products);
  const out: Shortfall[] = [];
  for (const [variantId, wanted] of demand) {
    const hit = index.get(variantId);
    if (!hit) { out.push({ variantId, title: "An item", wanted, available: 0, reason: "no longer available" }); continue; }
    const { product, variant } = hit;
    const a = variantAvailability(product, variant);
    const title = variant.title === "Default" ? product.title : `${product.title} (${variant.title})`;
    if (!a.canPurchase) { out.push({ variantId, title, wanted, available: 0, reason: a.label.toLowerCase() }); continue; }
    if (typeof variant.inventory === "number" && a.state !== "preorder" && variant.inventory < wanted) out.push({ variantId, title, wanted, available: Math.max(0, variant.inventory), reason: "not enough in stock" });
  }
  return out;
}

/** The colour a customer would call this piece: its Colour option, else the product subtitle, else a leading colour word in the title. */
export function colourOf(product: Product, variant: ProductVariant): string | undefined {
  const opt = variant.selectedOptions.Colour ?? variant.selectedOptions.Color;
  if (opt) return opt;
  if (product.subtitle && product.options.every((o) => o.name !== "Colour")) {
    // Subtitles such as "Royal Black" or "White" name the colour; descriptive ones ("Classic Saudi fit") are not colours.
    if (/^(royal |pristine |deep |cream |light |dark )?(black|white|grey|gray|navy|blue|green|emerald|gold|brown|cream|taupe|charcoal|obsidian|burgundy|ivory)/i.test(product.subtitle)) return product.subtitle;
  }
  const lead = product.title.match(/^(black|white|grey|navy|cream|brown|green|blue)\b/i);
  return lead ? lead[1] : undefined;
}

function matchesOption(product: Product, variant: ProductVariant, key: string, value: string): boolean {
  const v = value.toLowerCase();
  if (/^colou?r$/i.test(key)) return (colourOf(product, variant) ?? "").toLowerCase().includes(v);
  return variant.selectedOptions[key]?.toLowerCase() === v;
}

/** Turns a preset into a selection by matching option values; anything it cannot match is reported, never guessed. */
export function presetToSelection(preset: GiftPreset, products: Product[]): { selection: Selection; unresolved: string[] } {
  const items: SelectionItem[] = [];
  const unresolved: string[] = [];
  for (const it of preset.items) {
    const candidates = products.filter((p) => p.giftCategory === it.category && (!it.productHandle || p.handle === it.productHandle));
    const wanted = Object.entries(it.options ?? {});
    let found: { product: Product; variant: ProductVariant } | undefined;
    for (const product of candidates) {
      const v = product.variants.find((x) => wanted.every(([k, val]) => matchesOption(product, x, k, val)));
      if (v) { found = { product, variant: v }; break; }
    }
    if (!found) { unresolved.push(it.category); continue; }
    items.push({ variantId: found.variant.id, quantity: it.quantity ?? 1 });
  }
  return { selection: { boxId: preset.boxId, presetKey: preset.key, items }, unresolved };
}

/** Smallest box that fits the pieces, if any (used to suggest an upgrade when a selection does not fit). */
export function smallestFittingBox(config: GiftConfig, usedUnits: number, count: number): GiftBox | undefined {
  return [...config.boxes].sort((a, b) => a.capacityUnits - b.capacityUnits).find((b) => b.capacityUnits >= usedUnits && (!b.maxItems || count <= b.maxItems));
}
