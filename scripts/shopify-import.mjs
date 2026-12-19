#!/usr/bin/env node
/**
 * Brings Shopify export files into Supabase. SAFE BY DEFAULT: dry run unless --apply; never deletes; never overwrites existing records.
 * Put the exported files in ./private-exports/ (git-ignored) and NEVER commit them: they contain customers' personal data.
 *
 *   node scripts/shopify-import.mjs products  private-exports/products.csv            [--apply]   fills EMPTY SKUs; sets stock only where no count exists
 *   node scripts/shopify-import.mjs customers private-exports/customers.csv           [--apply] [--as-subscribed]
 *   node scripts/shopify-import.mjs orders    private-exports/orders.csv              [--apply]   history for reporting only
 *   node scripts/shopify-import.mjs reviews   data/reviews.json                       [--apply]   genuine Judge.me reviews -> pending moderation
 *
 * Marketing consent: only customers Shopify recorded as accepting marketing are considered. They are added as `pending` unless you pass
 * --as-subscribed, which is YOUR confirmation that the original sign-up wording covered email marketing (UK PECR). See docs/SHOPIFY_EXIT.md.
 * Credentials come from NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your shell. The target project host is printed first.
 */
import { readFileSync } from "node:fs";
import { customersFromCsv, ordersFromCsv, productsFromCsv } from "./lib/shopify-import.mjs";

const [kind, file] = process.argv.slice(2);
const APPLY = process.argv.includes("--apply"), AS_SUBSCRIBED = process.argv.includes("--as-subscribed");
if (!["products", "customers", "orders", "reviews"].includes(kind) || !file) { console.error("Usage: node scripts/shopify-import.mjs <products|customers|orders|reviews> <file> [--apply]"); process.exit(2); }
const text = readFileSync(file, "utf8");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;

const rows = kind === "products" ? productsFromCsv(text) : kind === "customers" ? customersFromCsv(text) : kind === "orders" ? ordersFromCsv(text) : JSON.parse(text);
console.log(`${kind}: ${rows.length} record(s) read from ${file}.`);
if (kind === "customers") console.log(`  ${rows.filter((r) => r.acceptsMarketing).length} accepted email marketing in Shopify; ${rows.filter((r) => !r.acceptsMarketing).length} did not (they will NOT be added to the marketing list).`);
if (kind === "orders") console.log(`  total of ${(rows.reduce((s, o) => s + o.total_pence, 0) / 100).toFixed(2)} GBP across ${rows.length} orders (stored as history only, never mixed into live revenue).`);
if (!url || !key) { console.log(APPLY ? "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your shell to apply." : "Dry run (no credentials): parsed only."); process.exit(APPLY ? 1 : 0); }

const { createClient } = await import("@supabase/supabase-js");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
console.log(`Target project: ${new URL(url).host}${APPLY ? "" : "   (dry run: reading only)"}`);
const must = ({ data, error }, what) => { if (error) { console.error(`FAILED ${what}: ${error.message}`); process.exit(1); } return data; };
let done = 0, skipped = 0;
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

if (kind === "products") {
  const prods = must(await db.from("products").select("id,handle,product_variants(id,title,sku,inventory_quantity)"), "read products");
  const taken = new Set(prods.flatMap((p) => p.product_variants.map((v) => (v.sku ?? "").toLowerCase()).filter(Boolean)));
  for (const r of rows) {
    const v = prods.find((p) => p.handle === r.handle)?.product_variants.find((x) => x.title === r.variant);
    if (!v) { console.log(`  no match: ${r.handle} / ${r.variant}`); skipped++; continue; }
    if (r.sku && !v.sku && !taken.has(r.sku.toLowerCase())) { console.log(`  SKU ${r.sku} -> ${r.handle} / ${r.variant}`); if (APPLY) must(await db.from("product_variants").update({ sku: r.sku }).eq("id", v.id), "sku"); taken.add(r.sku.toLowerCase()); done++; }
    if (r.stock !== null && v.inventory_quantity === null) { console.log(`  stock ${r.stock} -> ${r.handle} / ${r.variant}`); if (APPLY) must(await db.rpc("adjust_inventory", { p_variant: v.id, p_mode: "set", p_value: r.stock, p_reason: "initial", p_actor: "shopify-import", p_note: "opening count from Shopify export", p_ref: null }), "stock"); done++; }
  }
} else if (kind === "customers") {
  for (const part of chunk(rows, 200)) {
    const emails = part.map((r) => r.email);
    const have = new Set(must(await db.from("customers").select("email").in("email", emails), "read customers").map((r) => r.email));
    const fresh = part.filter((r) => !have.has(r.email));
    skipped += part.length - fresh.length;
    if (APPLY && fresh.length) must(await db.from("customers").insert(fresh.map((r) => ({ email: r.email, name: r.name, orders_count: 0, total_spent_pence: 0 }))), "customers");   // live order counts come only from real orders
    done += fresh.length;
    const marketing = part.filter((r) => r.acceptsMarketing);
    const haveSub = new Set(must(await db.from("subscribers").select("email").in("email", marketing.map((r) => r.email)), "read subscribers").map((r) => r.email));
    for (const r of marketing.filter((x) => !haveSub.has(x.email))) {
      if (!APPLY) continue;
      const wording = "Imported from the previous Shopify store, where this person accepted email marketing at sign-up.";
      const sub = must(await db.from("subscribers").insert({ email: r.email, status: AS_SUBSCRIBED ? "subscribed" : "pending", source: "shopify-import", consent_text: wording, confirmed_at: AS_SUBSCRIBED ? new Date().toISOString() : null }).select("id").single(), "subscriber");
      must(await db.from("consent_events").insert({ subscriber_id: sub.id, action: "opt_in", text_shown: wording, source: "shopify-import" }), "consent event");
    }
  }
  console.log(`  ${AS_SUBSCRIBED ? "marketing consent imported as subscribed" : "marketing consent imported as pending (not mailable until you confirm)"}.`);
} else if (kind === "orders") {
  for (const part of chunk(rows, 200)) {
    const have = new Set(must(await db.from("historical_orders").select("source_order").eq("source", "shopify").in("source_order", part.map((r) => r.source_order)), "read history").map((r) => r.source_order));
    const fresh = part.filter((r) => !have.has(r.source_order));
    skipped += part.length - fresh.length; done += fresh.length;
    if (APPLY && fresh.length) must(await db.from("historical_orders").insert(fresh.map((r) => ({ source: "shopify", ...r }))), "history");
  }
} else {
  // Reviews are imported as PENDING: the owner approves each in the dashboard before anything appears on the site.
  for (const r of rows) {
    const ref = String(r.id);
    const exists = must(await db.from("reviews").select("id").eq("source", "judgeme").eq("source_ref", ref).maybeSingle(), "read review");
    if (exists) { skipped++; continue; }
    done++;
    if (APPLY) must(await db.from("reviews").insert({ product_handle: r.product ?? null, rating: r.rating, title: r.title ?? null, body: r.body, author_name: r.name, source: "judgeme", source_ref: ref, verified_purchase: r.verified === true, status: "pending", reviewed_at: r.date, images: r.photos ?? [] }), "review");
  }
}
console.log(`${APPLY ? "Done" : "Plan"}: ${done} to add/changed, ${skipped} already present or unmatched.`);
