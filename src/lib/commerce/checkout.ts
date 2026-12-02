import type { Product } from "./types";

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
};
export type CheckoutResult = { ok: true; lines: CheckoutLine[] } | { ok: false; error: string };

/**
 * Re-prices a bag from the catalogue. The browser only ever sends variant ids
 * and quantities — never prices — so a tampered bag cannot change what is charged.
 */
export function buildCheckoutLines(items: unknown, products: Product[]): CheckoutResult {
  if (!Array.isArray(items) || items.length === 0) return { ok: false, error: "Your bag is empty." };
  if (items.length > MAX_LINES) return { ok: false, error: "Too many items in your bag." };

  const index = new Map<string, { product: Product; variant: Product["variants"][number] }>();
  for (const product of products) for (const variant of product.variants) index.set(variant.id, { product, variant });

  const merged = new Map<string, number>();
  for (const raw of items as CheckoutRequestItem[]) {
    const id = typeof raw?.variantId === "string" ? raw.variantId : "";
    const qty = Number(raw?.quantity);
    if (!index.has(id)) return { ok: false, error: "An item in your bag is no longer available. Please remove it and try again." };
    if (!Number.isInteger(qty) || qty < 1) return { ok: false, error: "Invalid quantity." };
    merged.set(id, Math.min(MAX_QTY, (merged.get(id) ?? 0) + qty));
  }

  const lines: CheckoutLine[] = [];
  for (const [id, quantity] of merged) {
    const { product, variant } = index.get(id)!;
    if (!variant.availableForSale) {
      const label = variant.title === "Default" ? product.title : `${product.title} (${variant.title})`;
      return { ok: false, error: `${label} is now sold out. Please remove it from your bag.` };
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
  return { ok: true, lines };
}
