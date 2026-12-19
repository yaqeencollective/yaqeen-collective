import type { GiftCategory } from "../commerce/types";

/** A physical box. Capacity is in "pack units" (see `packUnits` on products); values stay provisional until real samples are measured. */
export type GiftBox = {
  id: string;
  title: string;
  blurb?: string;
  /** Packaging and presentation price (0 = included). The owner sets this in the dashboard. */
  pricePence: number;
  capacityUnits: number;
  maxItems?: number;
  /** Packaging can be bought only when true; defaults false. */
  purchasable: boolean;
  /** Optional variant id when the box itself draws on inventory (a packaging SKU). */
  stockVariantId?: string;
  /** False until capacity has been checked against real samples. The dashboard flags this. */
  measured: boolean;
  dimensions?: string;
};

export type CategoryRule = {
  category: GiftCategory;
  label: string;
  /** Most units of this category in one box. */
  max: number;
  /** Shown but not selectable until at least one product of the category exists. */
  futureNote?: string;
};

export type BundleTier = { minItems: number; percent: number };

export type PresetItem = {
  category: GiftCategory;
  /** Optional: pin the product; otherwise the first product of the category is used. */
  productHandle?: string;
  /** Option values to match, e.g. { Colour: "Black", Size: "58" }. Missing options fall back to the first available variant. */
  options?: Record<string, string>;
  quantity?: number;
};

export type GiftPreset = {
  key: string;
  title: string;
  blurb?: string;
  audience: "men" | "women" | "couples";
  status: "live" | "coming_soon";
  boxId: string;
  items: PresetItem[];
  sort: number;
};

export type GiftConfig = {
  /** Master switch. False means no bundle can enter a bag or checkout, whatever else is true. */
  purchasingEnabled: boolean;
  messageMax: number;
  boxes: GiftBox[];
  categories: CategoryRule[];
  tiers: BundleTier[];
  presets: GiftPreset[];
};

export type SelectionItem = { variantId: string; quantity: number };
export type Selection = { boxId: string; presetKey?: string; items: SelectionItem[]; message?: string };
