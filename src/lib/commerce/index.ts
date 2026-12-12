import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readFileSync } from "node:fs";
import { localProvider, makeLocalProvider } from "./adapters/local";
import type { CommerceProvider } from "./types";
import { isUpcomingProduct } from "../availability";
import { futureFeaturesPublic } from "../launch-flags";
import { RANGES } from "../ranges";

/** Collections that exist only for something that has not launched. Never public while the launch switch is off. */
const FUTURE_COLLECTIONS = new Set(["winter-collection"]);
/** While the switch is off, a range shows the neutral wording from src/lib/ranges.ts, not stored copy that mentions things not yet launched. */
const neutral = <C extends { handle: string; description?: string | null }>(c: C): C => {
  const r = RANGES.find((x) => x.handle === c.handle);
  return r ? { ...c, description: r.purpose } : c;
};

export type * from "./types";

/**
 * The single entry point the UI uses for commerce data.
 * COMMERCE_PROVIDER = "local" (default, data/catalogue.json) | "supabase" (live, dashboard-managed).
 */
async function provider(): Promise<CommerceProvider> {
  if (process.env.COMMERCE_PROVIDER === "supabase") {
    return (await import("./adapters/supabase")).supabaseProvider;
  }
  // Isolated stress-test catalogue (tests/fixtures). Refused on the production deployment, so it can never serve real shoppers.
  if (process.env.COMMERCE_PROVIDER === "fixture" && process.env.COMMERCE_FIXTURE && process.env.VERCEL_ENV !== "production") {
    return makeLocalProvider(JSON.parse(readFileSync(process.env.COMMERCE_FIXTURE, "utf8")));
  }
  return localProvider;
}

export async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return (await provider()).getProducts();
}

export async function getProduct(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("products", `product:${handle}`);
  return (await provider()).getProduct(handle);
}

export async function getCollections() {
  "use cache";
  cacheLife("hours");
  cacheTag("collections", "products");
  const [collections, products] = await Promise.all([(await provider()).getCollections(), (await provider()).getProducts()]);
  if (futureFeaturesPublic()) return collections;
  // Products that have not launched are not listed in any public collection while the launch switch is off.
  const hidden = new Set(products.filter(isUpcomingProduct).map((p) => p.handle));
  return collections.filter((c) => !FUTURE_COLLECTIONS.has(c.handle)).map(neutral).map((c) => ({ ...c, productHandles: c.productHandles.filter((h) => !hidden.has(h)) }));
}

export async function getCollection(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("collections", "products", `collection:${handle}`);
  const found = await (await provider()).getCollection(handle);
  if (!found || futureFeaturesPublic()) return found;
  if (FUTURE_COLLECTIONS.has(handle)) return null;
  return { ...found, products: found.products.filter((p) => !isUpcomingProduct(p)), collection: { ...neutral(found.collection), productHandles: found.collection.productHandles.filter((h) => !found.products.some((p) => p.handle === h && isUpcomingProduct(p))) } };
}

export { formatMoney } from "../format";
