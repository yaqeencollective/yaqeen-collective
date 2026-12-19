/**
 * UK delivery rule — one source of truth (data/site.json → shipping). Used by the bag progress bar, the product page
 * and, server-side, by Stripe checkout so the advertised free-delivery threshold is actually enforced.
 */
export type UkRate = { free: boolean; amountPence: number; label: string };

export function ukShippingRate(subtotalPence: number, thresholdGBP: number, standardGBP: number): UkRate {
  const free = subtotalPence >= Math.round(thresholdGBP * 100);
  return free
    ? { free: true, amountPence: 0, label: "Free UK delivery" }
    : { free: false, amountPence: Math.round(standardGBP * 100), label: "UK Standard delivery" };
}

export const gbp = (n: number) => `£${Number.isInteger(n) ? n : n.toFixed(2)}`;
