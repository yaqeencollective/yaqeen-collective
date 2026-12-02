import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { localProvider } from "./adapters/local";
import type { CommerceProvider } from "./types";

export type * from "./types";

/**
 * The single entry point the UI uses for commerce data.
 * COMMERCE_PROVIDER = "local" (default) | "shopify". Medusa/Stripe adapters slot in here later.
 */
async function provider(): Promise<CommerceProvider> {
  if (process.env.COMMERCE_PROVIDER === "shopify") {
    return (await import("./adapters/shopify")).shopifyProvider;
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

/** Cart calls are per-visitor and never cached. */
export async function cartProvider() {
  return provider();
}

export { formatMoney } from "../format";
