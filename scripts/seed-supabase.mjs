#!/usr/bin/env node
/**
 * Loads the catalogue (data/catalogue.json, the verified Shopify snapshot) into Supabase.
 *
 * SAFE BY DEFAULT. This script only ever ADDS what is missing:
 *   - it never deletes a product, variant, image or collection;
 *   - it never changes stock, SKUs or the availability switches (lifecycle, purchasable, pre-order) of anything that already exists;
 *   - an existing product is left completely alone unless you pass --update-copy, which refreshes only its words and prices.
 * It writes NOTHING unless you pass --apply. Without it you get a plan (no credentials needed).
 *
 *   node scripts/seed-supabase.mjs                      # dry run: what would be added
 *   node scripts/seed-supabase.mjs --apply              # add missing products/variants/images/collections
 *   node scripts/seed-supabase.mjs --apply --update-copy        # also refresh title/summary/body/price of existing products
 *   node scripts/seed-supabase.mjs --apply --propose-skus       # fill EMPTY sku fields with proposed codes (editable in the dashboard)
 *   node scripts/seed-supabase.mjs --apply --with-stock         # set stock counts from the catalogue ONLY for variants with no count yet
 *
 * Needs migrations 001 to 011 applied, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (environment only, never a file in git).
 * The target project is printed before anything is written; check it is the project you mean.
 */
import { readFileSync } from "node:fs";

const flag = (f) => process.argv.includes(f);
const APPLY = flag("--apply"), UPDATE_COPY = flag("--update-copy"), PROPOSE_SKUS = flag("--propose-skus"), WITH_STOCK = flag("--with-stock");

const cat = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
const handleOf = (p) => p.proposedHandle ?? p.handle;
const handleMap = Object.fromEntries(cat.products.flatMap((p) => [[p.handle, handleOf(p)], [handleOf(p), handleOf(p)]]));
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com";
// The catalogue serves its own /media/products/ copies; rows need absolute URLs (swap for Storage URLs once uploaded).
const img = (f) => (cat._meta.imageBase.startsWith("/") ? SITE : "") + cat._meta.imageBase + (typeof f === "string" ? f : f.file);
const variantTitle = (v) => (v.title === "Default Title" ? "Default" : v.title);

/** A proposed SKU: YQ-<product>-<variant>, upper-case letters and digits. Only a starting point; the owner edits it in the dashboard. */
const abbr = (s, n) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, n);
function proposeSku(handle, title, taken) {
  const base = `YQ-${abbr(handle, 12)}${title === "Default" ? "" : `-${abbr(title, 8)}`}`;
  let sku = base, n = 2;
  while (taken.has(sku.toLowerCase())) sku = `${base}-${n++}`;
  taken.add(sku.toLowerCase());
  return sku;
}

const plan = cat.products.filter((p) => p.status === "active").map((p, position) => ({
  handle: handleOf(p),
  copy: { title: p.title, subtitle: p.subtitle ?? null, type: p.type, summary: p.summary, body: p.body, specs: p.specs ?? {}, highlights: p.highlights ?? [], hadith: p.hadith ?? null, size_guide: p.sizeGuide ?? null, tags: p.tags ?? [] },
  // Written ONLY when the product is created. After that the owner controls these in the dashboard.
  launch: { status: "active", position, lifecycle: p.lifecycle ?? "live", purchasable: p.purchasable ?? true, preorder_enabled: p.preorderEnabled ?? false, low_stock_threshold: p.lowStockThreshold ?? 3, preview: p.preview ?? false, provisional_price: p.provisionalPrice ? { min: p.provisionalPrice.min, max: p.provisionalPrice.max } : null, gift_category: p.giftCategory ?? null, pack_units: p.packUnits ?? null },
  variants: p.variants.map((v, i) => ({ title: variantTitle(v), price_amount: Number(v.price), compare_at_price: v.compareAtPrice ? Number(v.compareAtPrice) : null, options: v.options ?? {}, available: v.availableForSale, position: i, stock: v.inventory ?? null })),
  options: (p.options ?? []).map((name, i) => ({ name, position: i, values: [...new Set(p.variants.map((v) => v.options?.[name]).filter(Boolean))] })),
  // Role, size, `framed` (a poster with branding baked in: never cropped), fit and ground come from the catalogue so the live site renders photographs exactly as the local one does.
  images: p.images.map((f, i) => ({ url: img(f), alt: `${p.title}${p.subtitle ? ` – ${p.subtitle}` : ""}${i ? ` (view ${i + 1})` : ""}`, position: i, ...(typeof f === "string" ? {} : { width: f.w ?? null, height: f.h ?? null, role: f.role ?? null, framed: f.framed ?? false, fit: f.fit ?? null, ground: f.ground ?? null }) })),
}));
const collections = cat.collections.map((c, position) => ({ handle: c.handle, title: c.title, position, description: c.description ?? null, occasion: c.occasion === true, products: c.products.map((h) => handleMap[h] ?? h) }));
const sizeGuides = Object.entries(cat.sizeGuides ?? {}).map(([key, rows]) => ({ key, rows }));

console.log(`Catalogue: ${plan.length} products, ${plan.reduce((n, p) => n + p.variants.length, 0)} variants, ${plan.reduce((n, p) => n + p.images.length, 0)} images, ${collections.length} collections, ${sizeGuides.length} size guide(s).`);
const unresolved = collections.flatMap((c) => c.products.filter((h) => !plan.some((p) => p.handle === h)).map((h) => `${c.handle} -> ${h}`));
console.log(unresolved.length ? `WARNING: collection members with no product: ${unresolved.join(", ")}` : "OK: every collection member resolves to a product.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  if (APPLY) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your shell (see docs/FOUNDER_SETUP.md). Never put them in a file in git."); process.exit(1); }
  console.log("Dry run without credentials: nothing to compare against. Add --apply with credentials to load the catalogue.");
  process.exit(0);
}

const { createClient } = await import("@supabase/supabase-js");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => { if (error) { console.error(`FAILED ${what}: ${error.message}`); process.exit(1); } return data; };

console.log(`Target project: ${new URL(url).host}${APPLY ? "" : "   (dry run: reading only)"}`);
const say = (s) => console.log((APPLY ? "" : "[would] ") + s);

if (APPLY && sizeGuides.length) must(await db.from("size_guides").upsert(sizeGuides), "size_guides");

// SKUs already in use, so proposals never collide with the owner's own codes.
const takenSkus = new Set((must(await db.from("product_variants").select("sku").not("sku", "is", null), "read skus") ?? []).map((r) => String(r.sku).toLowerCase()));
const ids = {};
let added = 0, left = 0, updated = 0;
for (const p of plan) {
  const existing = (await db.from("products").select("id,handle").eq("handle", p.handle).maybeSingle()).data;
  let productId = existing?.id;
  if (!existing) {
    say(`add product ${p.handle} (${p.variants.length} variants, ${p.images.length} images)`);
    if (APPLY) productId = must(await db.from("products").insert({ handle: p.handle, ...p.copy, ...p.launch }).select("id").single(), `product ${p.handle}`).id;
    added++;
  } else if (UPDATE_COPY) {
    say(`refresh copy of ${p.handle}`);
    if (APPLY) must(await db.from("products").update(p.copy).eq("id", productId), `update ${p.handle}`);
    updated++;
  } else { left++; }
  if (productId) ids[p.handle] = productId;
  if (!productId) continue;   // dry run, new product: nothing to attach to yet

  // Variants: matched by (product, title). Existing ones keep their id, stock and SKU; only new ones are inserted.
  const have = new Map((must(await db.from("product_variants").select("id,title,sku,inventory_quantity").eq("product_id", productId), `read variants ${p.handle}`) ?? []).map((v) => [v.title, v]));
  for (const v of p.variants) {
    const cur = have.get(v.title);
    const { stock, ...row } = v;
    if (!cur) {
      say(`  add variant ${p.handle} / ${v.title}`);
      const extra = { ...(PROPOSE_SKUS ? { sku: proposeSku(p.handle, v.title, takenSkus) } : {}), ...(WITH_STOCK && stock !== null ? { inventory_quantity: stock } : {}) };
      if (APPLY) must(await db.from("product_variants").insert({ ...row, ...extra, product_id: productId }), `variant ${p.handle}/${v.title}`);
    } else {
      if (UPDATE_COPY) { say(`  refresh price of ${p.handle} / ${v.title}`); if (APPLY) must(await db.from("product_variants").update({ price_amount: v.price_amount, compare_at_price: v.compare_at_price, options: v.options }).eq("id", cur.id), `price ${p.handle}/${v.title}`); }
      if (PROPOSE_SKUS && !cur.sku) { const sku = proposeSku(p.handle, v.title, takenSkus); say(`  propose SKU ${sku} for ${p.handle} / ${v.title}`); if (APPLY) must(await db.from("product_variants").update({ sku }).eq("id", cur.id), `sku ${p.handle}/${v.title}`); }
      if (WITH_STOCK && stock !== null && cur.inventory_quantity === null) { say(`  set stock ${stock} for ${p.handle} / ${v.title} (had no count)`); if (APPLY) must(await db.rpc("adjust_inventory", { p_variant: cur.id, p_mode: "set", p_value: stock, p_reason: "initial", p_actor: "seed-script", p_note: "initial load from catalogue.json", p_ref: null }), `stock ${p.handle}/${v.title}`); }
    }
  }
  // Images: add the ones not attached yet; never remove or reorder what the owner has done.
  const haveImg = new Set((must(await db.from("product_images").select("url").eq("product_id", productId), `read images ${p.handle}`) ?? []).map((i) => i.url));
  const fresh = p.images.filter((i) => !haveImg.has(i.url));
  if (fresh.length && !existing) { if (APPLY) must(await db.from("product_images").insert(fresh.map((i) => ({ ...i, product_id: productId }))), `images ${p.handle}`); }
  // Options (display only) are safe to rebuild.
  if (!existing && p.options.length && APPLY) must(await db.from("product_options").insert(p.options.map((o) => ({ ...o, product_id: productId }))), `options ${p.handle}`);
}

for (const c of collections) {
  const cur = (await db.from("collections").select("id").eq("handle", c.handle).maybeSingle()).data;
  if (cur) continue;   // existing collections (and their order) belong to the owner
  say(`add collection ${c.handle} (${c.products.length} products)`);
  if (!APPLY) continue;
  const row = must(await db.from("collections").insert({ handle: c.handle, title: c.title, position: c.position, description: c.description, occasion: c.occasion }).select("id").single(), `collection ${c.handle}`);
  const members = c.products.filter((h) => ids[h]).map((h, position) => ({ collection_id: row.id, product_id: ids[h], position }));
  if (members.length) must(await db.from("collection_products").insert(members), `members ${c.handle}`);
}

console.log(`${APPLY ? "Done" : "Plan complete"}: ${added} product(s) added, ${updated} refreshed, ${left} already present and left untouched.`);
if (APPLY) console.log("Next: set COMMERCE_PROVIDER=supabase, then check stock and SKUs under /admin/stock before turning checkout on.");
