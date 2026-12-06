#!/usr/bin/env node
/**
 * Seeds Supabase from data/catalogue.json (the verified Shopify snapshot). Idempotent: re-running
 * updates products/collections by handle and rebuilds their variants/images/options.
 *
 *   node scripts/seed-supabase.mjs --dry     # prints what would be written, needs no credentials
 *   node scripts/seed-supabase.mjs           # needs NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *
 * Run migrations 001 + 002 first. Stock is left untracked (null) — set quantities in the dashboard.
 */
import { readFileSync } from "node:fs";

const cat = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
const dry = process.argv.includes("--dry");
const handleOf = (p) => p.proposedHandle ?? p.handle;
const handleMap = Object.fromEntries(cat.products.flatMap((p) => [[p.handle, handleOf(p)], [handleOf(p), handleOf(p)]]));
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";
// the catalogue serves its own /media/products/ copies; Supabase rows need absolute URLs (swap for Storage URLs once uploaded)
const img = (f) => (cat._meta.imageBase.startsWith("/") ? SITE : "") + cat._meta.imageBase + (typeof f === "string" ? f : f.file);

const plan = cat.products
  .filter((p) => p.status === "active")
  .map((p, position) => ({
    product: {
      handle: handleOf(p), title: p.title, subtitle: p.subtitle ?? null, type: p.type, summary: p.summary, body: p.body,
      specs: p.specs ?? {}, highlights: p.highlights ?? [], hadith: p.hadith ?? null, size_guide: p.sizeGuide ?? null,
      status: "active", position,
      // Lifecycle and gifting attributes (migration 007). Absent in the catalogue = live, as before.
      lifecycle: p.lifecycle ?? "live", purchasable: p.purchasable ?? true, preorder_enabled: p.preorderEnabled ?? false,
      low_stock_threshold: p.lowStockThreshold ?? 3, preview: p.preview ?? false,
      provisional_price: p.provisionalPrice ? { min: p.provisionalPrice.min, max: p.provisionalPrice.max } : null,
      gift_category: p.giftCategory ?? null, pack_units: p.packUnits ?? null,
    },
    variants: p.variants.map((v, i) => ({
      title: v.title === "Default Title" ? "Default" : v.title, price_amount: Number(v.price),
      compare_at_price: v.compareAtPrice ? Number(v.compareAtPrice) : null, options: v.options ?? {},
      available: v.availableForSale, position: i,
      // Only written when the catalogue states a figure. NOTE: this script rebuilds variants, so re-running it on a live shop resets stock.
      ...(v.inventory !== undefined && v.inventory !== null ? { inventory_quantity: v.inventory } : {}),
    })),
    options: (p.options ?? []).map((name, i) => ({
      name, position: i,
      values: [...new Set(p.variants.map((v) => v.options?.[name]).filter(Boolean))],
    })),
    images: p.images.map((f, i) => ({ url: img(f), alt: `${p.title}${p.subtitle ? ` – ${p.subtitle}` : ""}${i ? ` (view ${i + 1})` : ""}`, position: i })),
  }));

const collections = cat.collections.map((c, position) => ({
  handle: c.handle, title: c.title, position, description: c.description ?? null,
  products: c.products.map((h) => handleMap[h] ?? h),
}));
const sizeGuides = Object.entries(cat.sizeGuides ?? {}).map(([key, rows]) => ({ key, rows }));

console.log(`Plan: ${plan.length} products, ${plan.reduce((n, p) => n + p.variants.length, 0)} variants, ${plan.reduce((n, p) => n + p.images.length, 0)} images, ${collections.length} collections, ${sizeGuides.length} size guide(s)`);
if (dry) {
  const missing = collections.flatMap((c) => c.products.filter((h) => !plan.some((p) => p.product.handle === h)).map((h) => `${c.handle} → ${h}`));
  console.log(missing.length ? `⚠ collection members with no product: ${missing.join(", ")}` : "✓ every collection member resolves to a product");
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)."); process.exit(1); }

const { createClient } = await import("@supabase/supabase-js");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => { if (error) { console.error(`✗ ${what}: ${error.message}`); process.exit(1); } return data; };

must(await db.from("size_guides").upsert(sizeGuides), "size_guides");
const ids = {};
for (const p of plan) {
  const row = must(await db.from("products").upsert(p.product, { onConflict: "handle" }).select("id,handle").single(), `product ${p.product.handle}`);
  ids[row.handle] = row.id;
  for (const t of ["product_variants", "product_images", "product_options"]) must(await db.from(t).delete().eq("product_id", row.id), `clear ${t}`);
  must(await db.from("product_variants").insert(p.variants.map((v) => ({ ...v, product_id: row.id }))), `variants ${p.product.handle}`);
  if (p.images.length) must(await db.from("product_images").insert(p.images.map((i) => ({ ...i, product_id: row.id }))), `images ${p.product.handle}`);
  if (p.options.length) must(await db.from("product_options").insert(p.options.map((o) => ({ ...o, product_id: row.id }))), `options ${p.product.handle}`);
  console.log(`✓ ${p.product.handle}`);
}
for (const c of collections) {
  const row = must(await db.from("collections").upsert({ handle: c.handle, title: c.title, position: c.position, description: c.description ?? null }, { onConflict: "handle" }).select("id").single(), `collection ${c.handle}`);
  must(await db.from("collection_products").delete().eq("collection_id", row.id), "clear collection_products");
  const members = c.products.filter((h) => ids[h]).map((h, position) => ({ collection_id: row.id, product_id: ids[h], position }));
  if (members.length) must(await db.from("collection_products").insert(members), `members ${c.handle}`);
  console.log(`✓ collection ${c.handle} (${members.length})`);
}
console.log("Done. Set COMMERCE_PROVIDER=supabase to serve from the database.");
