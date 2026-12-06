import "server-only";
import { readFileSync } from "node:fs";
import reviewData from "../../data/reviews.json";
import type { Review } from "./reviews";

/**
 * The one place review data is read: the genuine Judge.me import (data/reviews.json). In the isolated stress-test build
 * (COMMERCE_PROVIDER=fixture, never on the production deployment) the fixture file may carry synthetic reviews so layouts can be
 * tested with very long text. Nothing is ever authored for the live site.
 */
export function loadReviews(): Review[] {
  if (process.env.COMMERCE_PROVIDER === "fixture" && process.env.COMMERCE_FIXTURE && process.env.VERCEL_ENV !== "production") {
    return (JSON.parse(readFileSync(process.env.COMMERCE_FIXTURE, "utf8")).reviews ?? []) as Review[];
  }
  return reviewData as Review[];
}
