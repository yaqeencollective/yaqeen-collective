/**
 * Provider-neutral commerce types. The UI only ever imports these —
 * never Supabase or Stripe types — so the backend can be swapped.
 */

export type Money = { amount: string; currencyCode: string };

/** What a photograph shows. Layouts choose by role, so better photography slots in with no code change. */
export type ImageRole = "front" | "back" | "detail" | "worn" | "flat" | "film";

export type ProductImage = {
  url: string;
  alt: string;
  width?: number;
  height?: number;
  role?: ImageRole;
  /** Focal point (percent) used when the frame crops the photograph. */
  focal?: { x: number; y: number };
  /** Supplied campaign poster with branding or a frame baked in: shown whole, never cropped. */
  framed?: boolean;
  /** "contain" shows the whole product on `ground` instead of cropping it (tall flat-lays). */
  fit?: "cover" | "contain";
  ground?: string;
};

export type ProductVariant = {
  id: string;
  title: string;
  price: Money;
  compareAtPrice: Money | null;
  /** Already accounts for stock: false when sold out or unpublished. */
  availableForSale: boolean;
  selectedOptions: Record<string, string>;
  image?: ProductImage;
  /** Units in stock when the provider tracks inventory (dashboard-managed); null = untracked. */
  inventory?: number | null;
  /** Public availability signal derived from stock on the server: true when tracked stock is at or below the low-stock threshold. Exact counts never leave the server (see `publicProduct`). */
  lowStock?: boolean;
  /** The provider has no counted stock for this variant yet. Such a variant is never purchasable: it becomes sellable only after the founder counts it (not a secret: it carries no quantity). */
  uncounted?: boolean;
};

/** Where a product is in its life. Only `live` products can ever read In stock / Low stock / Sold out / Pre-order. */
export type Lifecycle = "concept" | "coming_soon" | "launching_soon" | "live";

/** What a gift box can hold, by category. Hijab and abaya exist so those lines can join later with no code change. */
export type GiftCategory = "quran" | "prayer_mat" | "kufi" | "shemagh" | "thobe" | "djellaba" | "hijab" | "abaya";

export type Product = {
  id: string;
  handle: string;
  title: string;
  subtitle?: string;
  type: string;
  summary: string;
  body: string;
  specs: Record<string, string>;
  highlights: string[];
  hadith?: { text: string; source: string };
  sizeGuide?: string;
  sizeGuideRows?: { height: string; size: string }[];
  /** Free-form labels, e.g. "gift", "ramadan". Powers future gifting boxes / personalisation. */
  tags?: string[];
  options: { name: string; values: string[] }[];
  variants: ProductVariant[];
  images: ProductImage[];
  priceRange: { min: Money; max: Money };
  availableForSale: boolean;
  /** Absent = live (every product that existed before the lifecycle was introduced). */
  lifecycle?: Lifecycle;
  /** Hard purchasing gate: false keeps even a `live` product un-buyable until the owner switches it on. Absent = true. */
  purchasable?: boolean;
  /** Pre-order is only ever offered when this is explicitly true. */
  preorderEnabled?: boolean;
  /** Stock at or below this reads "Low stock" (tracked inventory only). */
  lowStockThreshold?: number;
  /** Shown instead of a firm price while the product has not been sourced (e.g. £54.99 to £59.99). */
  provisionalPrice?: { min: Money; max: Money };
  /** Photographs are concept previews, not the confirmed stock. Always labelled as such. */
  preview?: boolean;
  /** Which gift box slot this product can fill, and how much room it takes (box capacity units). */
  giftCategory?: GiftCategory;
  packUnits?: number;
};

export type Collection = {
  handle: string;
  title: string;
  description?: string;
  /** Merchandising or gift grouping (Jumu'ah, Eid, gifting): not a product category, so it never appears in category filters. */
  occasion?: boolean;
  productHandles: string[];
};

export interface CommerceProvider {
  readonly name: string;
  getProducts(): Promise<Product[]>;
  getProduct(handle: string): Promise<Product | null>;
  getCollections(): Promise<Collection[]>;
  getCollection(handle: string): Promise<{ collection: Collection; products: Product[] } | null>;
}
