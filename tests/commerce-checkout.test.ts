import { describe, expect, it } from "vitest";
import { localProvider } from "@/lib/commerce/adapters/local";
import { buildCheckoutLines, MAX_QTY } from "@/lib/commerce/checkout";

async function variants() {
  const products = await localProvider.getProducts();
  return { products, byHandle: (h: string) => products.find((p) => p.handle === h)! };
}

describe("checkout re-pricing (the browser never supplies prices)", () => {
  it("prices lines from the catalogue, ignoring any client-sent price", async () => {
    const { products, byHandle } = await variants();
    const kufi = byHandle("masri-banded-kufi-white");
    const res = buildCheckoutLines([{ variantId: kufi.variants[0].id, quantity: 2, price: { amount: "0.01" } }], products);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.lines[0].unitAmountPence).toBe(1499);
      expect(res.lines[0].quantity).toBe(2);
      expect(res.lines[0].currency).toBe("gbp");
    }
  });

  it("rejects unknown variants, empty bags and bad quantities", async () => {
    const { products, byHandle } = await variants();
    const id = byHandle("al-qafsah").variants[0].id;
    expect(buildCheckoutLines([], products).ok).toBe(false);
    expect(buildCheckoutLines("nope", products).ok).toBe(false);
    expect(buildCheckoutLines([{ variantId: "fake", quantity: 1 }], products).ok).toBe(false);
    expect(buildCheckoutLines([{ variantId: id, quantity: 0 }], products).ok).toBe(false);
    expect(buildCheckoutLines([{ variantId: id, quantity: 1.5 }], products).ok).toBe(false);
    expect(buildCheckoutLines([{ variantId: id, quantity: -3 }], products).ok).toBe(false);
  });

  it("refuses sold-out variants", async () => {
    const { products, byHandle } = await variants();
    const soldOut = byHandle("black-saudi-thobe-ad-daffa").variants.find((v) => !v.availableForSale)!;
    const res = buildCheckoutLines([{ variantId: soldOut.id, quantity: 1 }], products);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/sold out/i);
  });

  it("merges duplicate lines and caps quantity", async () => {
    const { products, byHandle } = await variants();
    const id = byHandle("al-qafsah").variants[0].id;
    const res = buildCheckoutLines([{ variantId: id, quantity: 8 }, { variantId: id, quantity: 8 }], products);
    expect(res.ok && res.lines).toHaveLength(1);
    if (res.ok) expect(res.lines[0].quantity).toBe(MAX_QTY);
  });
});
