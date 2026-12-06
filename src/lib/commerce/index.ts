import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readFileSync } from "node:fs";
import { localProvider, makeLocalProvider } from "./adapters/local";
import type { CommerceProvider } from "./types";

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
  cacheTag("collections");
  return (await provider()).getCollections();
}

export async function getCollection(handle: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("collections", `collection:${handle}`);
  return (await provider()).getCollection(handle);
}

export { formatMoney } from "../format";
