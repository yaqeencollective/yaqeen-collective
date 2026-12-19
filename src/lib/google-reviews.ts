/**
 * Google Business Profile links and settings. Only the Place ID is stored (Google allows that); review text is never kept.
 * Reviews of the BUSINESS are always labelled as Google reviews and are never mixed into product ratings.
 */
const PLACE_ID = /^[A-Za-z0-9_-]{10,200}$/;
export const validPlaceId = (v: unknown): v is string => typeof v === "string" && PLACE_ID.test(v);

/** Official "write a review" and "see reviews" links, built from the Place ID. Returns null until the Place ID is known. */
export function googleLinks(placeId: string | null | undefined) {
  if (!placeId || !validPlaceId(placeId)) return null;
  const id = encodeURIComponent(placeId);
  return { write: `https://search.google.com/local/writereview?placeid=${id}`, read: `https://search.google.com/local/reviews?placeid=${id}` };
}

/** Rules that stop review gating and incentives. Asserted in tests and in the email template. */
export const GOOGLE_INVITE_RULES = {
  everyCustomerIsInvited: true,
  incentivesOffered: false,
  filteredBySatisfaction: false,
} as const;
