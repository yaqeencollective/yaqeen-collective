import { describe, expect, it } from "vitest";
import { publicProduct, lowOf } from "@/lib/commerce/public";
import { slimProduct } from "@/lib/gifts/slim";
import { variantAvailability, productAvailability } from "@/lib/availability";
import type { Product } from "@/lib/commerce/types";

const money = (a: string) => ({ amount: a, currencyCode: "GBP" });
const v = (id: string, inventory: number | null, available = true) => ({ id, title: id, price: money("30.00"), compareAtPrice: null, availableForSale: available, selectedOptions: { Size: id }, inventory });
const product = (over: Partial<Product> = {}): Product => ({
  id: "p", handle: "h", title: "T", type: "Thobe", summary: "s", body: "b", specs: {}, highlights: [], options: [{ name: "Size", values: ["a", "b", "c", "d"] }],
  variants: [v("a", 0, false), v("b", 2), v("c", 40), v("d", null)], images: [], priceRange: { min: money("30.00"), max: money("30.00") }, availableForSale: true, ...over,
});

describe("exact stock is private", () => {
  it("publicProduct removes every count but keeps a low-stock signal", () => {
    const out = publicProduct(product());
    expect(JSON.stringify(out)).not.toMatch(/"inventory"/);
    expect(out.variants.map((x) => x.lowStock)).toEqual([false, true, false, false]);
    expect(out.variants.map((x) => x.availableForSale)).toEqual([false, true, true, true]);
  });
  it("respects the product's own low-stock threshold", () => {
    expect(lowOf({ lowStockThreshold: 50 }, { inventory: 40 })).toBe(true);
    expect(lowOf({}, { inventory: 4 })).toBe(false);
    expect(lowOf({}, { inventory: 3 })).toBe(true);
    expect(lowOf({}, { inventory: 0 })).toBe(false);
  });
  it("the gift configurator payload carries no counts", () => {
    const out = slimProduct(product());
    expect(JSON.stringify(out)).not.toMatch(/"inventory"/);
    expect(out.variants[1].lowStock).toBe(true);
  });
  it("availability states survive redaction", () => {
    const red = publicProduct(product());
    expect(variantAvailability(red, red.variants[1]).state).toBe("low_stock");
    expect(variantAvailability(red, red.variants[2]).state).toBe("in_stock");
    expect(variantAvailability(red, red.variants[0]).state).toBe("sold_out");
    expect(variantAvailability(red, red.variants[1]).remaining).toBeUndefined();
    expect(productAvailability(red).state).toBe("in_stock");
  });
});
