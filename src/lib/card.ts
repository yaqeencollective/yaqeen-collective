import { formatMoney } from "./format";
import type { Product, ProductImage } from "./commerce/types";
import { cardImage, hoverImage } from "./media-roles";
import type { BagItem } from "@/context/bag-context";
import { productAvailability, type AvailabilityState } from "./availability";
import { catalogueOnly } from "./launch-flags";

/** Slim, serialisable product summary used by every grid / rail / search surface (safe for client components). */
export type CardProduct = {
  id: string;
  handle: string;
  title: string;
  subtitle?: string;
  type: string;
  image?: ProductImage;
  /** Optional second view (worn, back, detail) for the desktop hover cross-fade. Never framed posters. */
  hoverImage?: ProductImage;
  /** Short availability line a buyer needs at a glance, e.g. "3 colours" or "Sizes 54 to 62". */
  options?: string;
  /** Lowest price as a number, for sorting. */
  price: number;
  priceLabel: string;
  /** First sentence(s) of the catalogue summary, trimmed: shown only on a featured card. */
  summary?: string;
  available: boolean;
  /** Availability state and its customer-facing label ("Coming soon", "Sold out", ...). */
  state: AvailabilityState;
  stateLabel: string;
  /** Price is provisional (product not yet sourced). */
  provisional?: boolean;
  quick: Omit<BagItem, "quantity"> | null;
  /** Catalogue-only mode: show no availability badge and no add button, never claim stock. */
  catalogue?: boolean;
};

export function priceLabel(p: Pick<Product, "priceRange" | "provisionalPrice">) {
  if (p.provisionalPrice) {
    const { min, max } = p.provisionalPrice;
    return min.amount === max.amount ? `${formatMoney(min)} provisional` : `${formatMoney(min)} to ${formatMoney(max)} provisional`;
  }
  const { min, max } = p.priceRange;
  return min.amount === max.amount ? formatMoney(min) : `From ${formatMoney(min)}`;
}

/** One-tap add is only offered for single-variant, purchasable products. */
export function quickItem(p: Product): CardProduct["quick"] {
  if (!productAvailability(p).canPurchase) return null;
  const sellable = p.variants.filter((v) => v.availableForSale);
  if (sellable.length !== 1 || p.variants.length !== 1) return null;
  const v = sellable[0];
  return {
    variantId: v.id,
    productHandle: p.handle,
    productTitle: p.title,
    variantTitle: v.title !== "Default" && v.title !== "Default Title" ? v.title : undefined,
    price: v.price,
    image: (() => { const i = v.image ?? cardImage(p.images); return i ? { url: i.url, alt: i.alt } : undefined; })(),
  };
}

/** "3 colours", "Sizes 54 to 62": only what the catalogue really offers, and only when it is more than one choice. */
export function optionSummary(p: Pick<Product, "options" | "variants">, allVariants = false): string | undefined {
  const parts: string[] = [];
  for (const o of p.options) {
    const n = o.name.toLowerCase();
    const live = o.values.filter((v) => p.variants.some((x) => (allVariants || x.availableForSale) && x.selectedOptions[o.name] === v));
    if (live.length < 2) continue;
    if (n === "colour" || n === "color") parts.push(`${live.length} colours`);
    else if (n === "size") {
      const nums = live.map(Number);
      parts.push(nums.every((x) => Number.isFinite(x)) ? `Sizes ${Math.min(...nums)} to ${Math.max(...nums)}` : `${live.length} sizes`);
    }
  }
  return parts.length ? parts.join(" · ") : undefined;
}

export function toCard(p: Product): CardProduct {
  const a = productAvailability(p);
  const lead = cardImage(p.images);
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle,
    type: p.type,
    image: lead,
    hoverImage: hoverImage(p.images, lead),
    options: optionSummary(p, catalogueOnly()),
    price: Number(p.priceRange.min.amount),
    priceLabel: priceLabel(p),
    summary: p.summary ? (p.summary.length > 150 ? p.summary.slice(0, 150).replace(/\s+\S*$/, "") + "…" : p.summary) : undefined,
    available: a.canPurchase,
    state: a.state,
    stateLabel: a.label,
    provisional: p.provisionalPrice ? true : undefined,
    quick: quickItem(p),
    catalogue: catalogueOnly() || undefined,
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
