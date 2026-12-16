import { describe, expect, it } from "vitest";
import catalogue from "../data/catalogue.json";
import redirectData from "../data/redirects.json";
import { buildRedirects } from "@/lib/redirects";
import { localProvider } from "@/lib/commerce/adapters/local";

/** The six premium shemagh names (founder, 16 Dec 2026). Mapping is by colour, confirmed against the live titles, descriptions and photographs. */
const MAP = [
  { handle: "al-mukallah-royal-black", title: "Al Sitr", colour: "Black", arabic: "الستر", slug: "al-sitr" },
  { handle: "ar-rawdah", title: "Al Safa", colour: "White", arabic: "الصفاء", slug: "al-safa" },
  { handle: "al-qafsah", title: "Al Bahr", colour: "Navy", arabic: "البحر", slug: "al-bahr" },
  { handle: "ath-thalib", title: "Al Zaytun", colour: "Emerald", arabic: "الزيتون", slug: "al-zaytun" },
  { handle: "al-bahiyyah", title: "Al Fiddah", colour: "Grey", arabic: "الفضة", slug: "al-fiddah" },
  { handle: "as-sayyani", title: "Al Raml", colour: "Cream Gold", arabic: "الرمل", slug: "al-raml" },
];

describe("premium shemagh names", () => {
  it("each new name is on the product that has that colour, and internal handles are unchanged", async () => {
    const products = await localProvider.getProducts();
    for (const m of MAP) {
      const p = products.find((x) => x.handle === m.handle);
      expect(p, m.handle).toBeTruthy();
      expect(p!.title).toBe(m.title);
      expect(p!.subtitle).toBe(m.colour);
    }
  });
  it("keeps the previous names for rollback and stores the Arabic name", () => {
    for (const m of MAP) {
      const p = (catalogue.products as { handle: string; previousTitle?: string; arabicName?: string }[]).find((x) => x.handle === m.handle || x.handle.includes(m.handle));
      expect(p?.previousTitle).toMatch(/Edition$/);
      expect(p?.arabicName).toBe(m.arabic);
    }
  });
  it("the new-name URLs redirect to the product, with no chains", () => {
    const map = buildRedirects(catalogue, redirectData.redirects);
    const sources = new Set(map.map((r) => r.source));
    for (const m of MAP) {
      const r = map.find((x) => x.source === `/products/${m.slug}`);
      expect(r?.destination).toBe(`/products/${m.handle}`);
      expect(sources.has(r!.destination)).toBe(false);
    }
  });
  it("the old Shopify URL of the white shemagh still goes straight to the live handle", () => {
    const map = buildRedirects(catalogue, redirectData.redirects);
    expect(map.find((r) => r.source === "/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery")?.destination).toBe("/products/ar-rawdah");
  });
});
