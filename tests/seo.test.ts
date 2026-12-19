import { describe, expect, it } from "vitest";
import catalogue from "../data/catalogue.json";
import redirectData from "../data/redirects.json";
import { localProvider } from "@/lib/commerce/adapters/local";
const getProducts = () => localProvider.getProducts();
const getCollections = () => localProvider.getCollections();
import { buildRedirects } from "@/lib/redirects";
import { SITE_URL, breadcrumbJsonLd, collectionDescription, collectionJsonLd, isIndexable, jsonLd, productDescription, productJsonLd, productTitle, websiteJsonLd } from "@/lib/seo";
import type { Review } from "@/lib/reviews";
import robots from "@/app/robots";
import nextConfig from "../next.config";

const review = (rating: number): Review => ({ id: String(rating), name: "Test C.", rating, body: "Fixture", date: "2026-01-01", photos: [], verified: false });

describe("titles and descriptions", async () => {
  const products = await getProducts();
  const by = (h: string) => products.find((p) => p.handle === h)!;
  it("adds the product type only when the name does not already say it", () => {
    expect(productTitle(by("al-mukallah-royal-black"))).toBe("Al Sitr Shemagh, Black");
    expect(productTitle({ title: "Masri Banded Kufi", subtitle: "White", type: "Kufi" })).toBe("Masri Banded Kufi, White");
  });
  it("every product has a unique title and a description of a sensible length", () => {
    const titles = products.map(productTitle);
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of products) {
      const d = productDescription(p);
      expect(d.length, p.handle).toBeGreaterThan(70);
      expect(d.length, p.handle).toBeLessThan(230);
      expect(d).not.toMatch(/—/);
    }
  });
  it("collection descriptions are factual and unique", async () => {
    const out: string[] = [];
    for (const c of await getCollections()) {
      const prods = products.filter((p) => c.productHandles.includes(p.handle));
      const d = collectionDescription(c, prods);
      expect(d, c.handle).not.toMatch(/—/);
      out.push(d);
    }
    expect(new Set(out).size).toBe(out.length);
  });
});

describe("structured data tells the truth", async () => {
  const [p] = await getProducts();
  it("publishes no offers while checkout is not live", () => {
    expect(productJsonLd(p, { checkoutLive: false })).not.toHaveProperty("offers");
  });
  it("publishes provider availability once checkout is live", () => {
    const ld = productJsonLd(p, { checkoutLive: true }) as { offers: { availability: string; price: string; priceCurrency: string }[] };
    expect(ld.offers.length).toBe(p.variants.length);
    ld.offers.forEach((o, i) => {
      expect(o.availability).toBe(p.variants[i].availableForSale ? "https://schema.org/InStock" : "https://schema.org/OutOfStock");
      expect(o.priceCurrency).toBe("GBP");
      expect(o.price).toMatch(/^\d+\.\d{2}$/);
    });
  });
  it("never invents ratings: aggregateRating only from genuine imported reviews", () => {
    expect(productJsonLd(p, { checkoutLive: true, reviews: [] })).not.toHaveProperty("aggregateRating");
    const ld = productJsonLd(p, { checkoutLive: true, reviews: [review(5), review(4)] }) as { aggregateRating: { ratingValue: string; reviewCount: number } };
    expect(ld.aggregateRating).toMatchObject({ ratingValue: "4.5", reviewCount: 2 });
  });
  it("uses absolute image URLs", () => {
    for (const img of (productJsonLd(p, { checkoutLive: false }) as { image: string[] }).image) expect(img).toMatch(/^https?:\/\//);
  });
  it("breadcrumbs, website and collection data are well formed", () => {
    const b = breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Shop", path: "/shop" }]);
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(b.itemListElement[1].item).toBe(`${SITE_URL}/shop`);
    expect(JSON.stringify(websiteJsonLd())).toContain("search_term_string");
    expect(collectionJsonLd({ handle: "x", title: "X" }, "d", [{ handle: "a" }]).mainEntity.itemListElement).toHaveLength(1);
  });
  it("escapes </script> in inline JSON", () => {
    expect(jsonLd({ a: "</script><b>" })).not.toContain("</script>");
  });
  it("never publishes an address, opening hours or phone", async () => {
    const all = JSON.stringify([productJsonLd(p, { checkoutLive: true }), websiteJsonLd()]);
    expect(all).not.toMatch(/address|openingHours|telephone/i);
  });
});

describe("indexing policy", () => {
  it("only the production deployment is indexable", () => {
    expect(isIndexable("production")).toBe(true);
    expect(isIndexable(undefined)).toBe(true);
    expect(isIndexable("preview")).toBe(false);
    expect(isIndexable("development")).toBe(false);
  });
  it("robots keeps private and unvalidated routes out", () => {
    const r = robots() as { rules: { disallow: string[] }; sitemap: string };
    expect(r.rules.disallow).toEqual(expect.arrayContaining(["/cart", "/gift/", "/api/", "/search", "/checkout/"]));
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

describe("Shopify redirect map", async () => {
  const map = buildRedirects(catalogue, redirectData.redirects);
  const products = await getProducts();
  const collections = await getCollections();
  const live = new Set<string>([
    "/", "/shop", "/cart", "/pages/about", "/pages/faq", "/pages/contact", "/pages/shipping", "/pages/returns",
    ...products.map((p) => `/products/${p.handle}`),
    ...collections.map((c) => `/collections/${c.handle}`),
  ]);
  const sources = new Set(map.map((r) => r.source));
  it("every destination is a live route (or a parameterised copy of one)", () => {
    for (const r of map) {
      if (r.destination.includes(":")) expect(r.destination).toBe("/products/:p");
      else expect(live.has(r.destination), `${r.source} -> ${r.destination}`).toBe(true);
    }
  });
  it("has no loops or two-hop chains", () => {
    for (const r of map) {
      expect(r.source).not.toBe(r.destination);
      expect(sources.has(r.destination), `${r.source} chains through ${r.destination}`).toBe(false);
    }
  });
  it("covers every changed product handle (including the collection-scoped Shopify form) and every legacy collection handle", () => {
    for (const p of catalogue.products as { handle: string; proposedHandle?: string }[]) {
      if (p.proposedHandle && p.proposedHandle !== p.handle) {
        expect(map.find((r) => r.source === `/products/${p.handle}`)?.destination).toBe(`/products/${p.proposedHandle}`);
        expect(map.find((r) => r.source === `/collections/:c/products/${p.handle}`)?.destination).toBe(`/products/${p.proposedHandle}`);
      }
    }
    for (const c of catalogue.collections as { handle: string; legacyHandles?: string[] }[]) for (const old of c.legacyHandles ?? []) expect(map.find((r) => r.source === `/collections/${old}`)?.destination).toBe(`/collections/${c.handle}`);
  });
  it("no rule can redirect a live page to itself (a :path* rule matches the bare path: use :path+)", () => {
    for (const r of map) if (/:\w+\*/.test(r.source)) {
      const bare = r.source.replace(/\/:\w+\*$/, "");
      expect(live.has(bare) && r.destination === bare, `${r.source} would loop on ${bare}`).toBe(false);
      expect(r.destination === bare || !live.has(bare), `${r.source}`).toBe(true);
    }
  });
  it("keeps the generic collection-product rule last, all permanent", () => {
    expect(map[map.length - 1]).toMatchObject({ source: "/collections/:c/products/:p", destination: "/products/:p" });
    expect(map.every((r) => r.permanent)).toBe(true);
  });
  it("preserves the redirects that existed before the data-driven map", () => {
    const before: [string, string][] = [
      ["/products/untitled-may21_11-49-46", "/products/portable-pocket-prayer-mat"],
      ["/products/shemagh-ar-rawdah-pristine-white-with-red-cream-embroidery", "/products/ar-rawdah"],
      ["/products/masri-banded-kufi", "/products/masri-banded-kufi-white"],
      ["/collections/shemaghs-1", "/collections/signature-shemaghs"],
      ["/collections/all-shemaghs", "/collections/signature-shemaghs"],
      ["/collections/all", "/shop"],
      ["/pages/abous-us", "/pages/about"],
      ["/policies/refund-policy", "/pages/returns"],
      ["/policies/shipping-policy", "/pages/shipping"],
    ];
    for (const [s, d] of before) expect(map.find((r) => r.source === s)?.destination, s).toBe(d);
  });
});

describe("preview deployments are never indexed", () => {
  it("sends X-Robots-Tag noindex for non-production Vercel environments only", async () => {
    const prev = process.env.VERCEL_ENV;
    try {
      process.env.VERCEL_ENV = "preview";
      const preview = await nextConfig.headers!();
      const flat = (h: Awaited<ReturnType<NonNullable<typeof nextConfig.headers>>>) => h.flatMap((r) => r.headers);
      expect(flat(preview)).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
      process.env.VERCEL_ENV = "production";
      const prod = flat(await nextConfig.headers!());
      expect(prod.some((h) => h.key === "X-Robots-Tag")).toBe(false);
      expect(prod).toContainEqual({ key: "X-Content-Type-Options", value: "nosniff" });
    } finally {
      if (prev === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = prev;
    }
  });
});
