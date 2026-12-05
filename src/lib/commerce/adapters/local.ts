import catalogue from "../../../../data/catalogue.json";
import type { Collection, CommerceProvider, ImageRole, Money, Product, ProductImage } from "../types";

/**
 * Read-only provider backed by data/catalogue.json (the verified Shopify snapshot).
 * Used for local development, previews and tests. Has no live stock.
 */

type RawImage = string | { file: string; w?: number; h?: number; role?: ImageRole; focal?: { x: number; y: number }; framed?: boolean; fit?: "cover" | "contain"; ground?: string };
type RawVariant = (typeof catalogue.products)[number]["variants"][number] & { image?: string };
type RawProduct = (typeof catalogue.products)[number] & {
  hadith?: { text: string; source: string };
  sizeGuide?: string;
  proposedHandle?: string;
  tags?: string[];
};

const CURRENCY = catalogue._meta.currency;
const imageUrl = (file: string) => catalogue._meta.imageBase + file;
const money = (amount: string): Money => ({ amount, currencyCode: CURRENCY });

export function mapProduct(raw: RawProduct): Product {
  const images: ProductImage[] = (raw.images as unknown as RawImage[]).map((img, i) => {
    const m = typeof img === "string" ? { file: img } : img;
    return {
      url: imageUrl(m.file),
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
    price: money(v.price),
    compareAtPrice: v.compareAtPrice ? money(v.compareAtPrice) : null,
    availableForSale: v.availableForSale,
    selectedOptions: v.options as Record<string, string>,
    image: v.image ? { url: imageUrl(v.image), alt: `${raw.title}, ${v.title}` } : undefined,
  }));

  const options = raw.options.map((name) => ({
    name,
    values: [...new Set(variants.map((v) => v.selectedOptions[name]).filter(Boolean))],
  }));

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
      ? (catalogue.sizeGuides as Record<string, { height: string; size: string }[]>)[raw.sizeGuide]
      : undefined,
    options,
    variants,
    images,
    priceRange: { min: money(min), max: money(max) },
    availableForSale: variants.some((v) => v.availableForSale),
  };
}

const products: Product[] = (catalogue.products as RawProduct[])
  .filter((p) => p.status === "active")
  .map(mapProduct);

/** Map of every handle (legacy Shopify + proposed) → canonical handle. */
export const handleMap: Record<string, string> = Object.fromEntries(
  (catalogue.products as RawProduct[]).flatMap((p) => {
    const canonical = p.proposedHandle ?? p.handle;
    return [[p.handle, canonical], [canonical, canonical]];
  }),
);

const collections: Collection[] = catalogue.collections.map((c) => ({
  handle: c.handle,
  title: c.title,
  occasion: (c as { occasion?: boolean }).occasion ?? false,
  productHandles: c.products.map((h) => handleMap[h] ?? h),
}));

export const localProvider: CommerceProvider = {
  name: "local",
  async getProducts() {
    return products;
  },
  async getProduct(handle) {
    const canonical = handleMap[handle] ?? handle;
    return products.find((p) => p.handle === canonical) ?? null;
  },
  async getCollections() {
    return collections;
  },
  async getCollection(handle) {
    const collection = collections.find((c) => c.handle === handle);
    if (!collection) return null;
    const list = collection.productHandles
      .map((h) => products.find((p) => p.handle === h))
      .filter((p): p is Product => Boolean(p));
    return { collection, products: list };
  },
};
