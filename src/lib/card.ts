import { formatMoney } from "./format";
import type { Product } from "./commerce/types";
import type { BagItem } from "@/context/bag-context";

/** Slim, serialisable product summary used by every grid / rail / search surface (safe for client components). */
export type CardProduct = {
  id: string;
  handle: string;
  title: string;
  subtitle?: string;
  type: string;
  image?: { url: string; alt: string };
  /** Lowest price as a number, for sorting. */
  price: number;
  priceLabel: string;
  available: boolean;
  quick: Omit<BagItem, "quantity"> | null;
};

export function priceLabel(p: Pick<Product, "priceRange">) {
  const { min, max } = p.priceRange;
  return min.amount === max.amount ? formatMoney(min) : `From ${formatMoney(min)}`;
}

/** One-tap add is only offered for single-variant, purchasable products. */
export function quickItem(p: Product): CardProduct["quick"] {
  const sellable = p.variants.filter((v) => v.availableForSale);
  if (sellable.length !== 1 || p.variants.length !== 1) return null;
  const v = sellable[0];
  return {
    variantId: v.id,
    productHandle: p.handle,
    productTitle: p.title,
    variantTitle: v.title !== "Default" && v.title !== "Default Title" ? v.title : undefined,
    price: v.price,
    image: v.image ?? p.images[0],
  };
}

export function toCard(p: Product): CardProduct {
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle,
    type: p.type,
    image: p.images[0],
    price: Number(p.priceRange.min.amount),
    priceLabel: priceLabel(p),
    available: p.availableForSale,
    quick: quickItem(p),
  };
}

export type SortKey = "featured" | "price-asc" | "price-desc" | "name";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "name", label: "Name: A–Z" },
];

export function sortCards(cards: CardProduct[], key: SortKey): CardProduct[] {
  if (key === "featured") return cards;
  const out = [...cards];
  if (key === "price-asc") out.sort((a, b) => a.price - b.price);
  if (key === "price-desc") out.sort((a, b) => b.price - a.price);
  if (key === "name") out.sort((a, b) => a.title.localeCompare(b.title) || (a.subtitle ?? "").localeCompare(b.subtitle ?? ""));
  return out;
}
