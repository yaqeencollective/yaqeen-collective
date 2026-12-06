/**
 * Stripe Tax for Checkout. DORMANT: Yaqeen is NOT VAT-registered, so this must stay off (STRIPE_AUTOMATIC_TAX unset). While it is off nothing
 * here changes the request: no VAT is charged, no tax fields are sent, and no copy on the site says prices include VAT.
 *
 * It is kept so VAT can be switched on later without new engineering, but only after (1) the business is registered with HMRC, (2) the Stripe
 * Dashboard has a head-office address, a default product tax code and the UK registration, and (3) the founder approves (docs/STRIPE.md,
 * docs/VAT.md). Registering is a business decision this code never makes.
 *
 * When it IS on, prices are treated as VAT-inclusive (tax_behavior "inclusive"): Stripe carves the VAT out of the existing final price, so the
 * customer's total does not change, so the order-amount check (commit_checkout flags a mismatch for review) is not triggered. That keeps today's GBP prices but means VAT would come out
 * of Yaqeen's revenue (one sixth of a 20% price). Adding VAT on top ("exclusive") would raise every price and would also break the paid-amount
 * check, so it is deliberately NOT offered here; it needs a founder pricing decision and a webhook change.
 */
export const automaticTaxOn = (env: Record<string, string | undefined> = process.env) => env.STRIPE_AUTOMATIC_TAX === "on";

type Rate = { shipping_rate_data: Record<string, unknown> };

/** Adds tax_behavior to every shipping option when tax is on; returns them untouched otherwise. */
export function shippingOptionsForTax<T extends Rate>(options: T[], on: boolean): T[] {
  if (!on) return options;
  return options.map((o) => ({ ...o, shipping_rate_data: { ...o.shipping_rate_data, tax_behavior: "inclusive" } }));
}

/** Adds tax_behavior to a line's price_data when tax is on. */
export const priceDataForTax = <T extends Record<string, unknown>>(price: T, on: boolean): T => (on ? { ...price, tax_behavior: "inclusive" } : price);
