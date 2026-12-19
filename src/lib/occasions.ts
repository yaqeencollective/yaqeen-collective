import type { Product } from "./commerce/types";

/** Tag that marks a gift product as supplier-, quality- and margin-validated by the owner. */
export const VALIDATED_TAG = "validated";

type Item = { soon?: boolean; gift?: boolean };

/**
 * Pure launch gate for occasion and gift entries. An entry is public only when it is really live:
 * the collection holds at least one available product (and, for gifts, one the owner has validated).
 * "Coming soon" entries need the section's `showComingSoon` switch. Empty or unvalidated entries never render.
 */
export function occasionVisible(item: Item, products: Pick<Product, "availableForSale" | "tags">[], showComingSoon = false): boolean {
  if (item.soon) return showComingSoon;
  const sellable = products.filter((p) => p.availableForSale);
  if (item.gift) return sellable.some((p) => p.tags?.includes(VALIDATED_TAG));
  return sellable.length > 0;
}
