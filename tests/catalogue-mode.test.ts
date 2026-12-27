import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogueOnly, checkoutIsLive, ORDER_NOT_OPEN_NOTE } from "@/lib/launch-flags";
import { toCard } from "@/lib/card";
import type { Product } from "@/lib/commerce/types";

const money = (a: string) => ({ amount: a, currencyCode: "GBP" });
const variant = (id: string, colour: string, avail: boolean) => ({ id, title: colour, availableForSale: avail, selectedOptions: { Colour: colour }, price: money("14.99"), inventory: null });
const product = { id: "p", handle: "masri-banded-kufi", title: "Masri Banded Kufi", type: "Kufi", images: [], options: [{ name: "Colour", values: ["White", "Black", "Grey"] }],
  variants: [variant("1", "White", false), variant("2", "Black", false), variant("3", "Grey", false)], priceRange: { min: money("14.99"), max: money("14.99") }, lifecycle: "live", purchasable: true } as unknown as Product;

describe("catalogue-only mode", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is on whenever customer data collection is closed, and off once ordering is opened", () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", ""); expect(catalogueOnly()).toBe(true);
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "on"); expect(catalogueOnly()).toBe(false);
  });
  it("never claims payments are live with a Stripe key alone", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x"); vi.stubEnv("COLLECT_CUSTOMER_DATA", ""); expect(checkoutIsLive()).toBe(false);
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "on"); expect(checkoutIsLive()).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production"); expect(checkoutIsLive()).toBe(false);   // a test key on the real site never opens checkout
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x"); expect(checkoutIsLive()).toBe(true);
    vi.stubEnv("STRIPE_SECRET_KEY", ""); expect(checkoutIsLive()).toBe(false);
  });
  it("cards show the real colour count and carry the catalogue flag instead of an availability claim", () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "");
    const c = toCard(product);
    expect(c.catalogue).toBe(true); expect(c.options).toBe("3 colours"); expect(c.available).toBe(false);
  });
  it("opened ordering restores accurate availability (uncounted shows no colour count and no catalogue flag)", () => {
    vi.stubEnv("COLLECT_CUSTOMER_DATA", "on");
    const c = toCard(product);
    expect(c.catalogue).toBeUndefined(); expect(c.options).toBeUndefined();
  });
  it("the product-page line promises nothing about stock, dates or delivery and there is no site-wide banner", async () => {
    expect(ORDER_NOT_OPEN_NOTE).toMatch(/not open yet/); expect(ORDER_NOT_OPEN_NOTE).not.toMatch(/in stock|soon|back on|\d{4}|paused|maintenance|temporar/i);
    const { readFileSync } = await import("node:fs"); const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).not.toMatch(/ORDERING_PAUSED|ORDER_NOT_OPEN|temporarily paused/); expect(layout).toContain("announcement={config.announcement}");
  });

});
