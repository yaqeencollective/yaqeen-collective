import { describe, expect, it } from "vitest";
import { automaticTaxOn, priceDataForTax, shippingOptionsForTax } from "@/lib/stripe-tax";
import { stripeShipping, DEFAULT_SHIPPING } from "@/lib/shipping-config";

describe("Stripe Tax is off unless explicitly switched on", () => {
  it("defaults to off", () => {
    expect(automaticTaxOn({})).toBe(false);
    expect(automaticTaxOn({ STRIPE_AUTOMATIC_TAX: "true" })).toBe(false);
    expect(automaticTaxOn({ STRIPE_AUTOMATIC_TAX: "on" })).toBe(true);
  });
  it("changes nothing when off", () => {
    const o = stripeShipping(DEFAULT_SHIPPING, 2000).options;
    expect(shippingOptionsForTax(o, false)).toBe(o);
    const p = { currency: "gbp", unit_amount: 2499 };
    expect(priceDataForTax(p, false)).toBe(p);
  });
  it("marks prices and delivery VAT-inclusive when on, without changing any amount", () => {
    const o = stripeShipping(DEFAULT_SHIPPING, 2000).options;
    const t = shippingOptionsForTax(o, true);
    expect((t[0].shipping_rate_data as Record<string, unknown>).tax_behavior).toBe("inclusive");
    expect((t[0].shipping_rate_data as { fixed_amount: unknown }).fixed_amount).toEqual((o[0].shipping_rate_data as { fixed_amount: unknown }).fixed_amount);
    expect(priceDataForTax({ currency: "gbp", unit_amount: 2499 }, true)).toEqual({ currency: "gbp", unit_amount: 2499, tax_behavior: "inclusive" });
  });
});
