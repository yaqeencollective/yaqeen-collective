import "server-only";
import { createServerClient } from "@/lib/supabase/server";
import type { Collection, CommerceProvider, Money, Product, ProductImage } from "../types";

/**
 * Live, dashboard-managed catalogue (COMMERCE_PROVIDER=supabase).
 * Reads with the service-role key on the server only; the browser never talks to the database.
 */

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const money = (amount: number | string, currency = "GBP"): Money => ({
  amount: Number(amount).toFixed(2),
  currencyCode: currency,
});

export function storageUrl(bucket: string, path: string, base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") {
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

const imageOf = (img: Row, title: string, i: number): ProductImage | null => {
  const url = img.url ?? (img.storage_path ? storageUrl("product-images", img.storage_path) : null);
  if (!url) return null;
  return {
    url,
    alt: img.alt || `${title}${i ? ` (view ${i + 1})` : ""}`,
    width: img.width ?? undefined,
    height: img.height ?? undefined,
    role: img.role ?? undefined,
    focal: img.focal_x != null && img.focal_y != null ? { x: Number(img.focal_x), y: Number(img.focal_y) } : undefined,
    framed: img.framed ?? undefined,
    fit: img.fit ?? undefined,
    ground: img.ground ?? undefined,
  };
};

/** Pure row → Product mapping (unit-tested). `sizeGuides` maps size_guides.key → rows. */
export function mapSupabaseProduct(row: Row, sizeGuides: Record<string, { height: string; size: string }[]> = {}): Product {
  const variantsRaw: Row[] = [...(row.product_variants ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const variants = variantsRaw.map((v) => {
    const tracked = v.inventory_quantity !== null && v.inventory_quantity !== undefined;
    return {
      id: v.id as string,
      title: v.title as string,
      price: money(v.price_amount, v.price_currency ?? "GBP"),
      compareAtPrice:
        v.compare_at_price && Number(v.compare_at_price) > Number(v.price_amount)
          ? money(v.compare_at_price, v.price_currency ?? "GBP")
          : null,
      // Uncounted stock is not sellable: a variant must be counted by the founder before anyone can buy it.
      // A pre-order product is sold against its per-variant capacity (preorder_capacity), not against counted stock, so it needs no inventory count.
      availableForSale: v.available !== false && (row.preorder_enabled === true || (tracked && v.inventory_quantity > 0)),
      uncounted: !tracked,
      selectedOptions: (v.options ?? {}) as Record<string, string>,
      inventory: tracked ? (v.inventory_quantity as number) : null,
    };
  });

  const optionRows: Row[] = [...(row.product_options ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const options = optionRows.map((o) => ({ name: o.name as string, values: (o.values ?? []) as string[] }));

  const images = [...(row.product_images ?? [])]
    .sort((a: Row, b: Row) => (a.position ?? 0) - (b.position ?? 0))
    .map((img: Row, i: number) => imageOf(img, row.title, i))
    .filter((i): i is ProductImage => Boolean(i));

  const prices = variants.map((v) => Number(v.price.amount));
  const cur = variants[0]?.price.currencyCode ?? "GBP";
  // Absent column = a pre-007 product = live. An unrecognised value is never treated as live.
  const lifecycle = row.lifecycle == null ? "live" : (["concept", "coming_soon", "launching_soon", "live"] as const).find((l) => l === row.lifecycle) ?? "coming_soon";
  const purchasable = row.purchasable !== false;
  // A product that is not live and purchasable can never be sold, whatever its variant flags say.
  const sellable = lifecycle === "live" && purchasable;
  if (!sellable) for (const v of variants) v.availableForSale = false;
  const pp = row.provisional_price as { min?: string | number; max?: string | number } | null;

  return {
    id: row.id,
    handle: row.handle,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    type: row.type ?? "",
    summary: row.summary ?? "",
    body: row.body ?? "",
    specs: (row.specs ?? {}) as Record<string, string>,
    highlights: (row.highlights ?? []) as string[],
    hadith: row.hadith ?? undefined,
    sizeGuide: row.size_guide ?? undefined,
    sizeGuideRows: row.size_guide ? sizeGuides[row.size_guide] : undefined,
    tags: row.tags ?? [],
    options,
    variants,
    images,
    priceRange: { min: money(Math.min(...prices), cur), max: money(Math.max(...prices), cur) },
    availableForSale: variants.some((v) => v.availableForSale),
    lifecycle,
    purchasable,
    preorderEnabled: row.preorder_enabled === true,
    lowStockThreshold: typeof row.low_stock_threshold === "number" ? row.low_stock_threshold : undefined,
    provisionalPrice: pp && pp.min != null && pp.max != null ? { min: money(pp.min, cur), max: money(pp.max, cur) } : undefined,
    preview: row.preview === true ? true : undefined,
    giftCategory: row.gift_category ?? undefined,
    packUnits: row.pack_units != null ? Number(row.pack_units) : undefined,
  };
}

const PRODUCT_SELECT = "*, product_variants(*), product_images(*), product_options(*)";

async function loadSizeGuides() {
  const { data } = await createServerClient().from("size_guides").select("key,rows");
  return Object.fromEntries((data ?? []).map((g: Row) => [g.key, g.rows])) as Record<string, { height: string; size: string }[]>;
}

async function loadProducts(): Promise<Product[]> {
  const db = createServerClient();
  const [{ data, error }, guides] = await Promise.all([
    db.from("products").select(PRODUCT_SELECT).eq("status", "active").order("position"),
    loadSizeGuides(),
  ]);
  if (error) throw new Error(`Supabase products: ${error.message}`);
  return (data ?? []).map((r: Row) => mapSupabaseProduct(r, guides)).filter((p) => p.variants.length > 0);
}

/** Pure row → Collection mapping (unit-tested). `byId` maps product id → handle. */
export function mapSupabaseCollection(c: Row, byId: Map<string, string>): Collection {
  return {
    handle: c.handle,
    title: c.title,
    description: c.description ?? undefined,
    occasion: c.occasion === true,
    productHandles: [...(c.collection_products ?? [])]
      .sort((a: Row, b: Row) => (a.position ?? 0) - (b.position ?? 0))
      .map((cp: Row) => byId.get(cp.product_id))
      .filter((h): h is string => Boolean(h)),
  };
}

async function loadCollections(products: Product[]): Promise<Collection[]> {
  const { data, error } = await createServerClient()
    .from("collections")
    .select("handle,title,description,occasion,position,collection_products(position,product_id)")
    .order("position");
  if (error) throw new Error(`Supabase collections: ${error.message}`);
  const byId = new Map(products.map((p) => [p.id, p.handle]));
  return (data ?? []).map((c: Row) => mapSupabaseCollection(c, byId));
}

export const supabaseProvider: CommerceProvider = {
  name: "supabase",
  getProducts: loadProducts,
  async getProduct(handle) {
    return (await loadProducts()).find((p) => p.handle === handle) ?? null;
  },
  async getCollections() {
    return loadCollections(await loadProducts());
  },
  async getCollection(handle) {
    const products = await loadProducts();
    const collection = (await loadCollections(products)).find((c) => c.handle === handle);
    if (!collection) return null;
    const list = collection.productHandles
      .map((h) => products.find((p) => p.handle === h))
      .filter((p): p is Product => Boolean(p));
    return { collection, products: list };
  },
};
