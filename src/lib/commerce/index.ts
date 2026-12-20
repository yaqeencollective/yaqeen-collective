import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readFileSync } from "node:fs";
import { localProvider, makeLocalProvider } from "./adapters/local";
import type { CommerceProvider } from "./types";
import { isUpcomingProduct } from "../availability";
import { futureFeaturesPublic, isPrivateProduct } from "../launch-flags";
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
  return (await (await provider()).getProducts()).filter((p) => !isPrivateProduct(p));
}

export async function getProduct(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("products", `product:${handle}`);
  if (isPrivateProduct(handle)) return null;
  const found = await (await provider()).getProduct(handle);
  return found && isPrivateProduct(found) ? null : found;
}

export async function getCollections() {
  "use cache";
  cacheLife("hours");
  cacheTag("collections", "products");
  const [collections, products] = await Promise.all([(await provider()).getCollections(), (await provider()).getProducts()]);
  const open = futureFeaturesPublic();
  // Private products (launch.privateProducts) are never listed. Products that have not launched are also hidden while the launch switch is off.
  const hidden = new Set(products.filter((p) => isPrivateProduct(p) || (!open && isUpcomingProduct(p))).map((p) => p.handle));
  return collections
    .filter((c) => open || !FUTURE_COLLECTIONS.has(c.handle))
    .map((c) => (open ? c : neutral(c)))
    .map((c) => ({ ...c, productHandles: c.productHandles.filter((h) => !hidden.has(h)), hadHidden: c.productHandles.some((h) => hidden.has(h)) }))
    // A range that is empty only because everything in it is private or unlaunched disappears instead of showing an empty page.
    .filter((c) => c.productHandles.length > 0 || !c.hadHidden)
    .map(({ hadHidden: _h, ...c }) => c);
}

/** Handles of collections the public may open. Navigation, footer and homepage tiles use this to avoid links to a range that has nothing public in it. */
export async function getPublicCollectionHandles(): Promise<string[]> {
  return (await getCollections()).map((c) => c.handle);
}

export async function getCollection(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("collections", "products", `collection:${handle}`);
  const found = await (await provider()).getCollection(handle);
  if (!found) return found;
  const open = futureFeaturesPublic();
  if (!open && FUTURE_COLLECTIONS.has(handle)) return null;
  const hide = (p: { handle: string; tags?: string[]; lifecycle?: string; purchasable?: boolean }) => isPrivateProduct(p) || (!open && isUpcomingProduct(p as Parameters<typeof isUpcomingProduct>[0]));
  const gone = new Set(found.products.filter(hide).map((p) => p.handle));
  if (gone.size > 0 && found.products.every((p) => gone.has(p.handle))) return null;
  return { ...found, products: found.products.filter((p) => !gone.has(p.handle)), collection: { ...(open ? found.collection : neutral(found.collection)), productHandles: found.collection.productHandles.filter((h) => !gone.has(h) && !isPrivateProduct(h)) } };
}

export { formatMoney } from "../format";
