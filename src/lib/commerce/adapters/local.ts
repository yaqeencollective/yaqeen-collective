import catalogue from "../../../../data/catalogue.json";
import type { Collection, CommerceProvider, GiftCategory, ImageRole, Lifecycle, Money, Product, ProductImage } from "../types";

/**
 * Read-only provider backed by data/catalogue.json (the verified Shopify snapshot).
 * Used for local development, previews and tests. Has no live stock.
 */

type RawImage = string | { file: string; w?: number; h?: number; role?: ImageRole; focal?: { x: number; y: number }; framed?: boolean; fit?: "cover" | "contain"; ground?: string };
type RawVariant = (typeof catalogue.products)[number]["variants"][number] & { image?: string; inventory?: number | null };
type RawProduct = (typeof catalogue.products)[number] & {
  hadith?: { text: string; source: string };
  sizeGuide?: string;
  proposedHandle?: string;
  tags?: string[];
  lifecycle?: Lifecycle;
  purchasable?: boolean;
  preorderEnabled?: boolean;
  lowStockThreshold?: number;
  preview?: boolean;
  giftCategory?: GiftCategory;
  packUnits?: number;
};

const money = (amount: string, cat: Catalogue = catalogue): Money => ({ amount, currencyCode: cat._meta.currency });

type Catalogue = typeof catalogue;

export function mapProduct(raw: RawProduct, cat: Catalogue = catalogue): Product {
  const images: ProductImage[] = (raw.images as unknown as RawImage[]).map((img, i) => {
    const m = typeof img === "string" ? { file: img } : img;
    return {
      url: cat._meta.imageBase + m.file,
      alt: `${raw.title}${raw.subtitle ? `, ${raw.subtitle}` : ""}${i ? ` (view ${i + 1})` : ""}`,
      width: m.w,
      height: m.h,
      role: m.role,
      focal: m.focal,
      framed: m.framed,
      fit: m.fit,
      ground: m.ground,
    };
  });

  const variants = (raw.variants as RawVariant[]).map((v) => ({
    id: `local-variant-${v.shopifyId}`,
    title: v.title,
    price: money(v.price, cat),
    compareAtPrice: v.compareAtPrice ? money(v.compareAtPrice, cat) : null,
    availableForSale: v.availableForSale,
    selectedOptions: v.options as Record<string, string>,
    inventory: v.inventory,
    image: v.image ? { url: cat._meta.imageBase + v.image, alt: `${raw.title}, ${v.title}` } : undefined,
  }));

  const options = raw.options.map((name) => ({
    name,
    values: [...new Set(variants.map((v) => v.selectedOptions[name]).filter(Boolean))],
  }));

  const provisional = (raw as unknown as { provisionalPrice?: { min: string; max: string } }).provisionalPrice;
  const prices = variants.map((v) => Number(v.price.amount));
  const min = Math.min(...prices).toFixed(2);
  const max = Math.max(...prices).toFixed(2);

  return {
    id: `local-product-${raw.shopifyId}`,
    handle: raw.proposedHandle ?? raw.handle,
    title: raw.title,
    subtitle: raw.subtitle,
    type: raw.type,
    summary: raw.summary,
    body: raw.body,
    specs: raw.specs as Record<string, string>,
    highlights: raw.highlights,
    tags: raw.tags,
    hadith: raw.hadith,
    sizeGuide: raw.sizeGuide,
    sizeGuideRows: raw.sizeGuide
      ? (cat.sizeGuides as Record<string, { height: string; size: string }[]>)[raw.sizeGuide]
      : undefined,
    options,
    variants,
    images,
    priceRange: { min: money(min, cat), max: money(max, cat) },
    availableForSale: variants.some((v) => v.availableForSale),
    lifecycle: raw.lifecycle,
    purchasable: raw.purchasable,
    preorderEnabled: raw.preorderEnabled,
    lowStockThreshold: raw.lowStockThreshold,
    preview: raw.preview,
    giftCategory: raw.giftCategory,
    packUnits: raw.packUnits,
    provisionalPrice: provisional ? { min: money(provisional.min, cat), max: money(provisional.max, cat) } : undefined,
  };
}

/** Builds a read-only provider over any catalogue-shaped object. The shipped catalogue and the isolated stress-test fixture share this code. */
export function makeLocalProvider(cat: Catalogue): CommerceProvider {
  const products: Product[] = (cat.products as RawProduct[]).filter((p) => p.status === "active").map((p) => mapProduct(p, cat));
  const handles: Record<string, string> = Object.fromEntries((cat.products as RawProduct[]).flatMap((p) => { const c = p.proposedHandle ?? p.handle; return [[p.handle, c], [c, c]]; }));
  const collections: Collection[] = cat.collections.map((c) => ({
    handle: c.handle,
    title: c.title,
    description: (c as { description?: string }).description,
    occasion: (c as { occasion?: boolean }).occasion ?? false,
    productHandles: c.products.map((h) => handles[h] ?? h),
  }));
  return {
    name: "local",
    async getProducts() { return products; },
    async getProduct(handle) { const canonical = handles[handle] ?? handle; return products.find((p) => p.handle === canonical) ?? null; },
    async getCollections() { return collections; },
    async getCollection(handle) {
      const collection = collections.find((c) => c.handle === handle);
      if (!collection) return null;
      const list = collection.productHandles.map((h) => products.find((p) => p.handle === h)).filter((p): p is Product => Boolean(p));
      return { collection, products: list };
    },
  };
}

/** Map of every handle (legacy Shopify + proposed) → canonical handle. */
export const handleMap: Record<string, string> = Object.fromEntries(
  (catalogue.products as RawProduct[]).flatMap((p) => {
    const canonical = p.proposedHandle ?? p.handle;
    return [[p.handle, canonical], [canonical, canonical]];
  }),
);

export const localProvider: CommerceProvider = makeLocalProvider(catalogue);
