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
};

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
