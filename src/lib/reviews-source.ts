import "server-only";
import { readFileSync } from "node:fs";
import { cacheLife, cacheTag } from "next/cache";
import reviewData from "../../data/reviews.json";
import type { Review } from "./reviews";
import { dbReady } from "./db-ready";

/**
 * The one place review data is read. Never authored here:
 *  - data/reviews.json: the genuine Judge.me import (scripts/import-judgeme.mjs);
 *  - the `reviews` table: imports from Shopify/Judge.me/Google exports and, later, verified customers. Only rows the owner has APPROVED
 *    in the dashboard are shown. `verified` is true only where the source stated it.
 * In the isolated stress-test build (COMMERCE_PROVIDER=fixture, never on the production deployment) the fixture file may carry synthetic
 * reviews so layouts can be tested with very long text.
 */
type Row = { id: string; author_name: string; rating: number; title: string | null; body: string; reviewed_at: string | null; created_at: string; product_handle: string | null; images: unknown; verified_purchase: boolean };

export const reviewFromRow = (r: Row): Review => ({
  id: `db-${r.id}`, name: r.author_name, rating: r.rating, title: r.title ?? undefined, body: r.body, date: (r.reviewed_at ?? r.created_at).slice(0, 10),
  product: r.product_handle ?? undefined, photos: Array.isArray(r.images) ? r.images.filter((x): x is string => typeof x === "string") : [], verified: r.verified_purchase === true,
});

async function approvedFromDb(): Promise<Review[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("reviews");
  if (!dbReady()) return [];
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data } = await createServerClient().from("reviews").select("id,author_name,rating,title,body,reviewed_at,created_at,product_handle,images,verified_purchase").eq("status", "approved").order("created_at", { ascending: false }).limit(500);
    return ((data ?? []) as Row[]).map(reviewFromRow);
  } catch { return []; }
}

export async function loadReviews(): Promise<Review[]> {
  if (process.env.COMMERCE_PROVIDER === "fixture" && process.env.COMMERCE_FIXTURE && process.env.VERCEL_ENV !== "production") {
    return (JSON.parse(readFileSync(process.env.COMMERCE_FIXTURE, "utf8")).reviews ?? []) as Review[];
  }
  const fromFile = reviewData as Review[];
  const fromDb = await approvedFromDb();
  const seen = new Set(fromFile.map((r) => r.id));
  return [...fromFile, ...fromDb.filter((r) => !seen.has(r.id))];
}
