import type { Product } from "./types";
import { variantAvailability } from "../availability";
import { bundleDemand, evaluateSelection, mergeDemand, stockShortfalls, type Evaluation } from "../gifts/engine";
import type { GiftConfig } from "../gifts/types";

export const MAX_LINES = 20;
export const MAX_QTY = 10;

export type CheckoutRequestItem = { variantId: unknown; quantity: unknown };
export type CheckoutLine = {
  variantId: string;
  quantity: number;
  name: string;
  description?: string;
  unitAmountPence: number;
  currency: string;
  image?: string;
  /** Present on a gift box line: the server-resolved components, kept with the order. */
  bundle?: ResolvedBundle;
};

/** A gift box as the server resolved it. Nothing here comes from the browser except ids, quantities and the message text. */
export type ResolvedBundle = {
  boxId: string;
  presetKey: string | null;
  copies: number;
  components: { variantId: string; productHandle: string; title: string; variantTitle: string; category: string; quantity: number }[];
  message: string;
  unitPence: number;
  savingPence: number;
};

export type CheckoutResult =
  | { ok: true; lines: CheckoutLine[]; bundles: ResolvedBundle[]; /** variantId → units, individual lines and every box merged (shared SKUs). */ demand: Map<string, number> }
  | { ok: false; error: string; status?: number };

const MAX_BUNDLES = 5;

/** Resolves gift boxes from the browser's selection (box id, variant ids, quantities, message). Prices and availability are recomputed. */
function resolveBundles(raw: unknown, products: Product[], gifts: GiftConfig): { ok: true; bundles: { ev: Evaluation; copies: number; presetKey: string | null }[] } | { ok: false; error: string; status?: number } {
  if (raw == null) return { ok: true, bundles: [] };
  if (!Array.isArray(raw)) return { ok: false, error: "Invalid gift box." };
  if (raw.length > MAX_BUNDLES) return { ok: false, error: "Too many gift boxes in your bag." };
  const out: { ev: Evaluation; copies: number; presetKey: string | null }[] = [];
  for (const b of raw as Record<string, unknown>[]) {
    const copies = Number(b?.quantity);
    if (!Number.isInteger(copies) || copies < 1 || copies > MAX_QTY) return { ok: false, error: "Invalid quantity." };
    const ev = evaluateSelection({ boxId: b?.boxId, items: b?.items, message: b?.message }, products, gifts);
    if (!ev.valid) return { ok: false, error: ev.errors[0] ?? "That gift box cannot be made." };
    // The master switch and the box switch are the owner's: while either is off, no gift box can be paid for.
    if (!gifts.purchasingEnabled || !ev.box?.purchasable) return { ok: false, error: "Gift boxes are not on sale yet.", status: 409 };
    if (ev.blockers.length) return { ok: false, error: `${ev.blockers[0].title} is not available (${ev.blockers[0].reason.toLowerCase()}). Please change your gift box.`, status: 409 };
    out.push({ ev, copies, presetKey: typeof b?.presetKey === "string" && gifts.presets.some((p) => p.key === b.presetKey) ? b.presetKey : null });
  }
  return { ok: true, bundles: out };
}

/**
 * Re-prices a bag from the catalogue. The browser only ever sends variant ids
 * and quantities — never prices — so a tampered bag cannot change what is charged.
 */
export function buildCheckoutLines(items: unknown, products: Product[], opts: { bundles?: unknown; gifts?: GiftConfig } = {}): CheckoutResult {
  const list = Array.isArray(items) ? items : [];
  const bundleCount = Array.isArray(opts.bundles) ? opts.bundles.length : 0;
  if (list.length + bundleCount === 0 || (items != null && !Array.isArray(items))) return { ok: false, error: "Your bag is empty." };
  if (list.length + bundleCount > MAX_LINES) return { ok: false, error: "Too many items in your bag." };
  if (bundleCount && !opts.gifts) return { ok: false, error: "Gift boxes are not on sale yet.", status: 409 };

  const index = new Map<string, { product: Product; variant: Product["variants"][number] }>();
  for (const product of products) for (const variant of product.variants) index.set(variant.id, { product, variant });

  const merged = new Map<string, number>();
  for (const raw of list as CheckoutRequestItem[]) {
    const id = typeof raw?.variantId === "string" ? raw.variantId : "";
    const qty = Number(raw?.quantity);
    if (!index.has(id)) return { ok: false, error: "An item in your bag is no longer available. Please remove it and try again." };
    if (!Number.isInteger(qty) || qty < 1) return { ok: false, error: "Invalid quantity." };
    merged.set(id, Math.min(MAX_QTY, (merged.get(id) ?? 0) + qty));
  }

  const lines: CheckoutLine[] = [];
  for (const [id, quantity] of merged) {
    const { product, variant } = index.get(id)!;
    const state = variantAvailability(product, variant);
    if (!variant.availableForSale || !state.canPurchase) {
      const label = variant.title === "Default" ? product.title : `${product.title} (${variant.title})`;
      // A product that has not launched is "not available yet", never "sold out".
      return { ok: false, error: state.state === "sold_out" || state.state === "in_stock" || state.state === "low_stock" ? `${label} is now sold out. Please remove it from your bag.` : `${label} is not available to buy yet. Please remove it from your bag.` };
    }
    const image = (variant.image ?? product.images[0])?.url;
    lines.push({
      variantId: id,
      quantity,
      name: product.title,
      description: [product.subtitle, variant.title !== "Default" && variant.title !== "Default Title" ? variant.title : null].filter(Boolean).join(" · ") || undefined,
      unitAmountPence: Math.round(Number(variant.price.amount) * 100),
      currency: variant.price.currencyCode.toLowerCase(),
      image: image?.startsWith("https://") ? image : undefined,
    });
  }

  // Gift boxes: re-evaluated here; their parts draw on the same SKUs as individual lines.
  const resolved = resolveBundles(opts.bundles, products, opts.gifts ?? ({ purchasingEnabled: false } as GiftConfig));
  if (!resolved.ok) return resolved;
  const bundles: ResolvedBundle[] = [];
  for (const { ev, copies, presetKey } of resolved.bundles) {
    const bundle: ResolvedBundle = {
      boxId: ev.box!.id, presetKey, copies, message: ev.message, unitPence: ev.pricing.totalPence, savingPence: ev.pricing.savingPence,
      components: ev.lines.map((l) => ({ variantId: l.variantId, productHandle: l.productHandle, title: l.title, variantTitle: l.variantTitle, category: l.category, quantity: l.quantity })),
    };
    bundles.push(bundle);
    lines.push({
      variantId: `bundle:${ev.box!.id}`,
      quantity: copies,
      name: `Gift box: ${ev.box!.title}`,
      description: ev.lines.map((l) => `${l.quantity} x ${l.title}${l.variantTitle !== "Default" ? ` (${l.variantTitle})` : ""}`).join(", ").slice(0, 480),
      unitAmountPence: ev.pricing.totalPence,
      currency: "gbp",
      bundle,
    });
  }

  // Shared SKUs: a shemagh bagged alone and the same shemagh inside a box are one pool of stock.
  const demand = mergeDemand(new Map(merged), ...resolved.bundles.map((b) => bundleDemand(b.ev, b.copies)));
  const short = stockShortfalls(demand, products);
  if (short.length) {
    const f = short[0];
    // Never state the exact count: stock quantities are private (founder dashboard and server logic only).
    return { ok: false, status: 409, error: f.available > 0 ? `There is not enough stock of ${f.title} for that quantity. Please reduce the quantity in your bag.` : `${f.title} is ${f.reason}. Please change your bag.` };
  }
  return { ok: true, lines, bundles, demand };
}
