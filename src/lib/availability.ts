/**
 * Availability states. Pure and provider-neutral.
 *
 * The rule that matters: a product that has never launched is never "Sold out". Sold out, Low stock and In stock exist
 * only for `live` products; Pre-order exists only when the owner has switched it on explicitly. Nothing here can make
 * an upcoming product buyable: `canPurchase` is false for every state except a live, purchasable one.
 */
import type { Product, ProductVariant } from "./commerce/types";

export type AvailabilityState = "coming_soon" | "launching_soon" | "in_stock" | "low_stock" | "sold_out" | "preorder";

export type Availability = {
  state: AvailabilityState;
  label: string;
  /** Payment may be taken for this state. */
  canPurchase: boolean;
  /** An early-access / waiting-list form should be offered. */
  canRegisterInterest: boolean;
  /** Units left. Server-side use only: public payloads are redacted (`publicProduct`) so this is never set for the browser. */
  remaining?: number;
};

export const DEFAULT_LOW_STOCK = 3;

/** An existing (live) product whose stock has not been counted: unavailable now, with no launch promise and no countdown. */
export const UNAVAILABLE_LABEL = "Currently unavailable";

export const STATE_LABEL: Record<AvailabilityState, string> = {
  coming_soon: "Coming soon",
  launching_soon: "Launching soon",
  in_stock: "In stock",
  low_stock: "Low stock",
  sold_out: "Sold out",
  preorder: "Pre-order",
};

type Input = Pick<Product, "lifecycle" | "purchasable" | "preorderEnabled" | "lowStockThreshold"> & {
  /** Tracked units; null or undefined = untracked (the provider's flag decides). */
  inventory?: number | null;
  /** The provider's own availableForSale flag (used for untracked stock). */
  flag: boolean;
  /** Redacted public payloads carry this instead of the count. */
  lowStock?: boolean;
  /** No counted stock yet: never purchasable (the founder has not validated this variant). */
  uncounted?: boolean;
};

const make = (state: AvailabilityState, extra: Partial<Availability> = {}): Availability => ({
  state,
  label: extra.label ?? STATE_LABEL[state],
  canPurchase: state === "in_stock" || state === "low_stock" || state === "preorder",
  canRegisterInterest: state === "coming_soon" || state === "launching_soon" || state === "sold_out",
  ...extra,
});

export function availabilityOf(i: Input): Availability {
  const life = i.lifecycle ?? "live";
  if (life === "concept" || life === "coming_soon") return make("coming_soon");
  if (life === "launching_soon") return make("launching_soon");
  // Live, but the owner has not switched purchasing on: treated as launching soon, never as sold out.
  // (An existing product, not a new one: the label says so, and promises no launch.)
  if (i.purchasable === false) return make("launching_soon", { label: UNAVAILABLE_LABEL });

  const tracked = typeof i.inventory === "number";
  // Not counted yet: not for sale, and not "sold out" either (it never sold). Pre-order stays available when the owner switched it on.
  if (i.uncounted === true && !tracked && i.preorderEnabled !== true) return make("launching_soon", { label: UNAVAILABLE_LABEL });
  // Pre-order products are sold against per-variant pre-order capacity (enforced in the database at checkout), not counted stock.
  if (i.preorderEnabled === true && !tracked) return i.flag ? make("preorder") : make("sold_out");
  const units = tracked ? Math.max(0, i.inventory as number) : null;
  const inStock = tracked ? (units as number) > 0 : i.flag;
  if (!inStock) return i.preorderEnabled === true ? make("preorder") : make("sold_out");
  const threshold = i.lowStockThreshold ?? DEFAULT_LOW_STOCK;
  if (tracked && (units as number) <= threshold) return make("low_stock", { remaining: units as number });
  if (!tracked && i.lowStock === true) return make("low_stock");
  return make("in_stock");
}

export function variantAvailability(product: Product, variant: ProductVariant): Availability {
  return availabilityOf({ ...product, inventory: variant.inventory, lowStock: variant.lowStock, uncounted: variant.uncounted, flag: variant.availableForSale });
}

/** The most buyable state among a product's variants (so one sold-out size never hides the product). */
export function productAvailability(product: Product): Availability {
  const rank: Record<AvailabilityState, number> = { in_stock: 0, low_stock: 1, preorder: 2, launching_soon: 3, coming_soon: 4, sold_out: 5 };
  const all = product.variants.map((v) => variantAvailability(product, v));
  if (!all.length) return availabilityOf({ ...product, flag: product.availableForSale });
  return all.reduce((best, a) => (rank[a.state] < rank[best.state] ? a : best));
}

export const isUpcoming = (a: Availability) => a.state === "coming_soon" || a.state === "launching_soon";

/** A product that has not launched (or whose purchasing the owner has not switched on). Kept out of /shop, the feed, the sitemap and offers. */
export const isUpcomingProduct = (p: Pick<Product, "lifecycle" | "purchasable">) => (p.lifecycle ?? "live") !== "live" || p.purchasable === false;
