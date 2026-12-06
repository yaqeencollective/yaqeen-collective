/**
 * Stripe Tax for Checkout, OFF by default.
 *
 * Turning it on is a business decision, not a code one: Stripe Tax only collects tax where you have a registration (UK VAT needs you
 * to be VAT-registered), and its head-office address and a default product tax code must be set in the Stripe Dashboard first. Until
 * then nothing here changes what a customer is charged. Set STRIPE_AUTOMATIC_TAX=on only after that (see docs/STRIPE.md).
 *
 * Prices on this site are VAT-inclusive (what the customer sees is what they pay), so tax_behavior is "inclusive": Stripe works out
 * the VAT inside each price and the order total never changes. That keeps the paid-amount check in the webhook valid.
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
