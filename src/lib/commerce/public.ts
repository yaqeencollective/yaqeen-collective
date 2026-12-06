import type { Product, ProductVariant } from "./types";
import { DEFAULT_LOW_STOCK } from "../availability";

/** True when a tracked variant is in stock but at or below the product's low-stock threshold. Server-side only: needs the exact count. */
export function lowOf(p: Pick<Product, "lowStockThreshold">, v: Pick<ProductVariant, "inventory" | "lowStock">): boolean {
  if (typeof v.inventory === "number") return v.inventory > 0 && v.inventory <= (p.lowStockThreshold ?? DEFAULT_LOW_STOCK);
  return v.lowStock === true;
}

/**
 * The product as the browser may see it. Exact stock counts are private: they stay in server-side logic (checkout holds,
 * the gift engine on the server, the founder dashboard). Customers get availability states only. Pass every Product that
 * crosses into a client component through this function; `tests/public-stock.test.ts` guards it.
 */
export function publicProduct(p: Product): Product {
  return { ...p, variants: p.variants.map(({ inventory: _inventory, ...v }) => ({ ...v, lowStock: lowOf(p, { inventory: _inventory, lowStock: v.lowStock }) })) };
}
