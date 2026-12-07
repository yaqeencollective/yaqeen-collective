import { describe, expect, it } from "vitest";
import { mapSupabaseCollection, mapSupabaseProduct, storageUrl } from "@/lib/commerce/adapters/supabase";
import { mergeContentRows } from "@/lib/content";

const row = {
  id: "p1", handle: "test-thobe", title: "Test Thobe", subtitle: "Classic", type: "Thobe", summary: "s", body: "b",
  specs: { Colour: "White" }, highlights: ["a"], size_guide: "thobe", tags: ["gift"],
  product_variants: [
    { id: "v2", title: "56", price_amount: "29.99", price_currency: "GBP", compare_at_price: "24.00", options: { Size: "56" }, available: true, inventory_quantity: 0, position: 1 },
    { id: "v1", title: "54", price_amount: 29.99, options: { Size: "54" }, available: true, inventory_quantity: 3, position: 0 },
    { id: "v3", title: "58", price_amount: 29.99, options: { Size: "58" }, available: true, inventory_quantity: null, position: 2 },
    { id: "v4", title: "60", price_amount: 29.99, options: { Size: "60" }, available: false, inventory_quantity: 9, position: 3 },
  ],
  product_options: [{ name: "Size", values: ["54", "56", "58", "60"], position: 0 }],
  product_images: [
    { storage_path: "thobe/2.jpg", position: 1 },
    { url: "https://example.com/1.jpg", alt: "Front", position: 0 },
    { position: 2 },
  ],
};

describe("supabase row → Product mapping", () => {
  const p = mapSupabaseProduct(row, { thobe: [{ height: "5'8", size: "56" }] });

  it("sorts variants and derives availability from stock + flag", () => {
    expect(p.variants.map((v) => v.id)).toEqual(["v1", "v2", "v3", "v4"]);
    expect(p.variants.map((v) => v.availableForSale)).toEqual([true, false, false, false]); // 0 stock, uncounted (never sellable), unpublished
    expect(p.variants.map((v) => v.uncounted)).toEqual([false, false, true, false]);
    expect(p.availableForSale).toBe(true);
    expect(p.variants[0].inventory).toBe(3);
    expect(p.variants[2].inventory).toBeNull();
  });

  it("only keeps a compare-at price that is higher than the price", () => {
    expect(p.variants[1].compareAtPrice).toBeNull();
  });

  it("orders images, resolves storage paths and drops empty rows", () => {
    expect(p.images).toHaveLength(2);
    expect(p.images[0]).toEqual({ url: "https://example.com/1.jpg", alt: "Front" });
    expect(p.images[1].url).toContain("/storage/v1/object/public/product-images/thobe/2.jpg");
  });

  it("formats prices and attaches the size guide", () => {
    expect(p.priceRange.min.amount).toBe("29.99");
    expect(p.sizeGuideRows).toEqual([{ height: "5'8", size: "56" }]);
    expect(p.tags).toEqual(["gift"]);
  });

  it("builds public storage URLs", () => {
    expect(storageUrl("site-media", "a/b.mp4", "https://x.supabase.co")).toBe("https://x.supabase.co/storage/v1/object/public/site-media/a/b.mp4");
  });
});

describe("supabase row → Collection mapping", () => {
  const byId = new Map([["p1", "thobe"], ["p2", "kufi"]]);
  it("carries the occasion flag (false unless explicitly true) and orders members", () => {
    const c = mapSupabaseCollection(
      { handle: "eid", title: "Eid", description: null, occasion: true, collection_products: [{ position: 1, product_id: "p2" }, { position: 0, product_id: "p1" }, { position: 2, product_id: "gone" }] },
      byId,
    );
    expect(c.occasion).toBe(true);
    expect(c.description).toBeUndefined();
    expect(c.productHandles).toEqual(["thobe", "kufi"]);
    expect(mapSupabaseCollection({ handle: "a", title: "A" }, byId).occasion).toBe(false);
    expect(mapSupabaseCollection({ handle: "a", title: "A", occasion: null }, byId).occasion).toBe(false);
  });
});

describe("supabase image rows keep their presentation fields", () => {
  it("maps role, framed, fit and ground", () => {
    const p = mapSupabaseProduct({ ...row, product_images: [{ url: "/media/products/a.jpg", alt: "A", position: 0, width: 800, height: 1000, role: "front", framed: true, fit: "contain", ground: "#111" }] });
    expect(p.images[0]).toMatchObject({ role: "front", framed: true, fit: "contain", ground: "#111", width: 800, height: 1000 });
  });
});

describe("site content merge", () => {
  const sec = (id: string) => ({ id, type: "closing" as const, heading: "H" });
  const base = {
    media: { "home.hero": { kind: "video" as const, url: "https://old/v.mp4" } },
    config: {
      sections: [sec("a")],
      announcement: { enabled: true, text: "Old" },
      nav: { links: [{ label: "Shop", href: "/shop" }] },
      newsletter: {
        enabled: true, headline: "H", body: "B", cta: "Go", incentiveBody: "IB", consentText: "C",
        incentive: { enabled: false, approved: false, percent: 10, label: "10% off" },
        prompt: { enabled: true, delaySeconds: 45, scrollPercent: 55, cooldownDays: 30 },
      },
    },
  };

  it("overrides media, sections, announcement and nav from site_content rows", () => {
    const out = mergeContentRows(
      [
        { key: "media.home.story", value: { kind: "image", url: "https://x/y.jpg" } },
        { key: "media.home.hero", value: { kind: "video", url: "https://new/v.mp4", mobileUrl: "https://new/m.mp4" } },
        { key: "config.home.sections", value: [{ id: "x", type: "statement", text: "Hi" }] },
        { key: "config.announcement", value: { enabled: false, text: "New" } },
        { key: "config.nav", value: { links: [{ label: "Kufis", href: "/collections/kufis" }, { nope: 1 }] } },
      ],
      base,
    );
    expect(out.media["home.story"].url).toBe("https://x/y.jpg");
    expect(out.media["home.hero"].mobileUrl).toBe("https://new/m.mp4");
    expect(out.config.sections.map((s) => s.id)).toEqual(["x"]);
    expect(out.config.announcement).toEqual({ enabled: false, text: "New", href: undefined });
    expect(out.config.nav.links).toEqual([{ label: "Kufis", href: "/collections/kufis" }]);
  });

  it("merges newsletter config without losing defaults, and turns the incentive on from the dashboard", () => {
    const out = mergeContentRows([{ key: "config.newsletter", value: { headline: "Join", incentive: { enabled: true, percent: 15 } } }], base);
    expect(out.config.newsletter.headline).toBe("Join");
    expect(out.config.newsletter.body).toBe("B");
    expect(out.config.newsletter.incentive).toEqual({ enabled: true, approved: false, percent: 15, label: "10% off" });
    expect(out.config.newsletter.prompt.cooldownDays).toBe(30);
  });

  it("clears a slot when the value is null and ignores malformed rows", () => {
    const out = mergeContentRows(
      [
        { key: "media.home.hero", value: null },
        { key: "media.home.story", value: { nope: true } },
        { key: "config.home.sections", value: "garbage" },
        { key: "config.nav", value: { links: [] } },
      ],
      base,
    );
    expect(out.media["home.hero"]).toBeUndefined();
    expect(out.media["home.story"]).toBeUndefined();
    expect(out.config.sections.map((s) => s.id)).toEqual(["a"]); // fell back to defaults
    expect(out.config.nav.links).toHaveLength(1);
  });

  it("does not mutate the defaults", () => {
    mergeContentRows([{ key: "media.home.hero", value: null }, { key: "config.announcement", value: { text: "X" } }], base);
    expect(base.media["home.hero"]).toBeDefined();
    expect(base.config.announcement.text).toBe("Old");
  });
});

describe("lifecycle mapping (migration 007)", () => {
  const upcoming = { ...row, id: "p9", handle: "djellaba", lifecycle: "coming_soon", purchasable: false, preview: true, provisional_price: { min: "54.99", max: "59.99" }, gift_category: "djellaba", pack_units: "9.0", low_stock_threshold: 3 };
  it("rows without lifecycle columns stay live (existing products unchanged)", () => {
    const p = mapSupabaseProduct(row);
    expect(p.lifecycle).toBe("live");
    expect(p.purchasable).toBe(true);
    expect(p.preorderEnabled).toBe(false);
    expect(p.variants.some((v) => v.availableForSale)).toBe(true);
  });
  it("a coming-soon product can never be for sale, whatever its variant flags say", () => {
    const p = mapSupabaseProduct(upcoming);
    expect(p.lifecycle).toBe("coming_soon");
    expect(p.variants.every((v) => !v.availableForSale)).toBe(true);
    expect(p.availableForSale).toBe(false);
    expect(p.provisionalPrice).toEqual({ min: { amount: "54.99", currencyCode: "GBP" }, max: { amount: "59.99", currencyCode: "GBP" } });
    expect(p.giftCategory).toBe("djellaba");
    expect(p.packUnits).toBe(9);
    expect(p.preview).toBe(true);
  });
  it("a live product with purchasable=false is not for sale either", () => {
    const p = mapSupabaseProduct({ ...row, lifecycle: "live", purchasable: false });
    expect(p.availableForSale).toBe(false);
  });
  it("an unrecognised lifecycle value is never treated as live", () => {
    const p = mapSupabaseProduct({ ...row, lifecycle: "weird" });
    expect(p.lifecycle).toBe("coming_soon");
    expect(p.availableForSale).toBe(false);
  });
});
