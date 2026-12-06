import { describe, expect, it } from "vitest";
import catalogue from "../data/catalogue.json";
import { localProvider, handleMap } from "@/lib/commerce/adapters/local";
import nextConfig from "../next.config";

/** Verified against Shopify on 2026-12-01 (admin product list + storefront JSON). */
const EXPECTED: Record<string, { price: string; variants: number; stock: number }> = {
  "al-mukallah-royal-black": { price: "24.99", variants: 1, stock: 15 },
  "ar-rawdah": { price: "24.99", variants: 1, stock: 12 },
  "al-qafsah": { price: "24.99", variants: 1, stock: 10 },
  "as-sayyani": { price: "22.99", variants: 1, stock: 4 },
  "ath-thalib": { price: "22.99", variants: 1, stock: 6 },
  "al-bahiyyah": { price: "22.99", variants: 1, stock: 6 },
  "an-nur-collection": { price: "22.99", variants: 2, stock: 9 },
  "al-layl-collection": { price: "20.99", variants: 3, stock: 4 },
  "white-saudi-thobe-ad-daffa": { price: "29.99", variants: 5, stock: 5 },
  "black-saudi-thobe-ad-daffa": { price: "29.99", variants: 5, stock: 4 },
  "masri-banded-kufi-white": { price: "14.99", variants: 1, stock: 5 },
  "masri-banded-kufi-black": { price: "14.99", variants: 1, stock: 4 },
  "masri-banded-kufi-grey": { price: "14.99", variants: 1, stock: 3 },
  "portable-pocket-prayer-mat": { price: "4.99", variants: 3, stock: 270 },
};

describe("catalogue matches Shopify source", () => {
  it("has all 14 verified live products, plus only upcoming launch products", async () => {
    const products = await localProvider.getProducts();
    expect(products.filter((p) => !p.lifecycle).map((p) => p.handle).sort()).toEqual(Object.keys(EXPECTED).sort());
    // Everything else is an upcoming launch product: never purchasable, always labelled.
    for (const p of products.filter((x) => x.lifecycle)) {
      expect(["concept", "coming_soon", "launching_soon"]).toContain(p.lifecycle);
      expect(p.purchasable).toBe(false);
      expect(p.variants.every((v) => !v.availableForSale)).toBe(true);
    }
  });

  it.each(Object.entries(EXPECTED))("%s price, variants and stock", async (handle, exp) => {
    const p = await localProvider.getProduct(handle);
    expect(p).not.toBeNull();
    expect(p!.priceRange.min.amount).toBe(exp.price);
    expect(p!.variants).toHaveLength(exp.variants);
    const raw = catalogue.products.find((r) => handleMap[r.handle] === handle)!;
    expect(raw.inventorySnapshot).toBe(exp.stock);
  });

  it("only shows a compare-at price when it is higher than the price", async () => {
    for (const p of await localProvider.getProducts()) {
      for (const v of p.variants) {
        if (v.compareAtPrice) expect(Number(v.compareAtPrice.amount)).toBeGreaterThan(Number(v.price.amount));
      }
    }
  });

  it("black thobe sizes 54 and 62 are sold out", async () => {
    const p = await localProvider.getProduct("black-saudi-thobe-ad-daffa");
    const soldOut = p!.variants.filter((v) => !v.availableForSale).map((v) => v.title);
    expect(soldOut).toEqual(["54", "62"]);
  });

  it("every live product has an image with alt text (upcoming products wait for photography)", async () => {
    for (const p of (await localProvider.getProducts()).filter((x) => !x.lifecycle)) {
      expect(p.images.length).toBeGreaterThan(0);
      p.images.forEach((i) => expect(i.alt.length).toBeGreaterThan(3));
    }
  });

  it("collections only reference real products", async () => {
    const handles = new Set((await localProvider.getProducts()).map((p) => p.handle));
    for (const c of await localProvider.getCollections()) {
      c.productHandles.forEach((h) => expect(handles.has(h), `${c.handle} → ${h}`).toBe(true));
    }
  });

  it("legacy Shopify handles still resolve", async () => {
    expect((await localProvider.getProduct("untitled-may21_11-49-46"))?.handle).toBe("portable-pocket-prayer-mat");
  });

  it("every renamed handle has a permanent redirect", async () => {
    const redirects = await nextConfig.redirects!();
    for (const p of catalogue.products as Array<{ handle: string; proposedHandle?: string }>) {
      if (!p.proposedHandle) continue;
      expect(redirects).toContainEqual(expect.objectContaining({ source: `/products/${p.handle}`, destination: `/products/${p.proposedHandle}`, permanent: true }));
    }
  });
});
