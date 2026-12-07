/** Rating maths for product reviews. Google business reviews are NEVER passed in here: a business rating is not a product rating. */
export type Rated = { rating: number };

export type Stats = { count: number; average: number | null; distribution: Record<1 | 2 | 3 | 4 | 5, number> };

export function statsOf(reviews: Rated[]): Stats {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Stats["distribution"];
  let sum = 0, count = 0;
  for (const r of reviews) {
    if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5) continue;   // ignore malformed rows rather than guess
    distribution[r.rating as 1 | 2 | 3 | 4 | 5]++; sum += r.rating; count++;
  }
  return { count, average: count ? Math.round((sum / count) * 10) / 10 : null, distribution };
}

/** Whole-star bar widths in percent, for the distribution chart. */
export const barPercent = (s: Stats, star: 1 | 2 | 3 | 4 | 5) => (s.count ? Math.round((s.distribution[star] / s.count) * 100) : 0);

export type Filter = { product?: string | null; rating?: number | null; verifiedOnly?: boolean; withPhotos?: boolean };
export function filterReviews<T extends Rated & { product?: string; verified: boolean; photos: string[]; date: string }>(rows: T[], f: Filter): T[] {
  return rows
    .filter((r) => (f.product ? r.product === f.product : true) && (f.rating ? r.rating === f.rating : true) && (f.verifiedOnly ? r.verified : true) && (f.withPhotos ? r.photos.length > 0 : true))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Structured data may only describe real, product-specific ratings from this site, never Google reviews or the shop-wide average. */
export function ratingForStructuredData(productReviews: Rated[]) {
  const s = statsOf(productReviews);
  return s.count > 0 && s.average !== null ? { ratingValue: s.average, reviewCount: s.count } : null;
}
