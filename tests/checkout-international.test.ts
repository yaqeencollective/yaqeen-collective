import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultIntlConfig } from "../src/lib/intl-shipping";

const create = vi.fn(async (_p: Record<string, unknown>) => ({ url: "https://checkout.stripe.test/s", payment_method_types: ["card", "link", "revolut_pay"], id: "cs_test_1" }));
const hold = vi.fn(async (_r: unknown, _s: number, _e: Record<string, unknown>) => ({ ok: true as const, ref: "ref1" }));
let intl = defaultIntlConfig();
let weights = new Map<string, number>();

const product = (handle: string, vid: string) => ({ id: handle, handle, title: handle, subtitle: "", images: [], tags: [], variants: [{ id: vid, title: "Default", availableForSale: true, quantityAvailable: 5, price: { amount: "20.00", currencyCode: "GBP" }, options: [] }] });
vi.mock("@/lib/commerce", () => ({ getProducts: async () => [product("kufi", "v1")] }));
vi.mock("@/lib/gifts/load", () => ({ loadGiftConfig: async () => ({ purchasingEnabled: false }) }));
vi.mock("@/lib/stripe", () => ({ getStripeServer: async () => ({ checkout: { sessions: { create, expire: async () => undefined } } }) }));
vi.mock("@/lib/db-ready", () => ({ dbReady: () => true }));
vi.mock("@/lib/stock-hold", () => ({ SESSION_MINUTES: 30, holdStock: (r: unknown, s: number, e: Record<string, unknown>) => hold(r, s, e), releaseHold: async () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ allowRequest: async () => true }));
vi.mock("@/lib/shipping-settings", () => ({
  loadShippingConfigFresh: async () => ({ freeThresholdGBP: 50, ukStandardPriceGBP: 3.95, countries: ["GB", "FR"], internationalPriceGBP: 9, deliveryDays: null, approved: false }),
  loadIntlConfigFresh: async () => intl,
  loadWeightsByHandle: async () => weights,
}));
vi.mock("@/lib/availability", async (orig) => ({ ...(await orig<typeof import("../src/lib/availability")>()), variantAvailability: () => ({ canPurchase: true, state: "in_stock" }) }));

import { POST } from "../src/app/api/checkout/route";

const call = (body: unknown) => POST(new Request("http://x/api/checkout", { method: "POST", body: JSON.stringify(body) }) as never);
const items = [{ variantId: "v1", quantity: 2 }];

function enabledFrance() {
  const c = defaultIntlConfig();
  c.enabled = true; c.packagingWeightG = 60;
  c.rates.tracked = { "Zone A": [{ maxG: 2000, priceGBP: 15 }] };
  c.rates.standard = { "Zone A": [{ maxG: 500, priceGBP: 5.5 }, { maxG: 2000, priceGBP: 11 }] };
  c.countries.FR = { ...c.countries.FR, status: "enabled", zone: "Zone A", trackedZone: null, verifiedOn: "2026-12-20", dutiesNote: "Import VAT may be due on delivery.", restriction: "" };
  return c;
}

beforeEach(() => { create.mockClear(); hold.mockClear(); intl = defaultIntlConfig(); weights = new Map(); });

describe("checkout abroad is priced on the server", () => {
  it("UK checkout is unchanged: UK only, UK rate, no international option even if the old flat setting lists countries", async () => {
    const r = await call({ items });
    expect(r.status).toBe(200);
    const p = create.mock.calls[0][0] as { shipping_address_collection: { allowed_countries: string[] }; shipping_options: { shipping_rate_data: { fixed_amount: { amount: number } } }[] };
    expect(p.shipping_address_collection.allowed_countries).toEqual(["GB"]);
    expect(p.shipping_options.map((o) => o.shipping_rate_data.fixed_amount.amount)).toEqual([395]); // 2 x GBP 20 is below the free-delivery threshold
  });
  it("charges the exact server-calculated amount for the chosen destination and service, ignoring any amount sent by the browser", async () => {
    intl = enabledFrance(); weights = new Map([["kufi", 200]]);
    const r = await call({ items, destination: { country: "fr", service: "standard" }, shippingPence: 1, amountPence: 1 });
    expect(r.status).toBe(200);
    const p = create.mock.calls[0][0] as { shipping_address_collection: { allowed_countries: string[] }; shipping_options: { shipping_rate_data: { fixed_amount: { amount: number } } }[]; metadata: Record<string, string> };
    // weight 2 x 200 + 60 packaging = 460g -> band 500g -> 5.50 + 1.50 = 7.00 -> 700
    expect(p.shipping_options).toHaveLength(1);
    expect(p.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe(700);
    expect(p.shipping_address_collection.allowed_countries).toEqual(["FR"]);
    expect(p.metadata).toMatchObject({ ship_service: "standard", ship_weight_g: "460", ship_postage_pence: "550" });
    expect(hold.mock.calls[0][2]).toMatchObject({ internationalPence: 700, allowedCountries: ["FR"] });
  });
  it("refuses when a weight is missing, the country is unverified or blocked, or the service is unknown; no Stripe session is created", async () => {
    intl = enabledFrance();
    for (const [dest, w] of [[{ country: "FR", service: "standard" }, undefined], [{ country: "DE", service: "standard" }, 200], [{ country: "RU", service: "standard" }, 200], [{ country: "FR", service: "pigeon" }, 200], [{ country: "FR" }, 200]] as const) {
      weights = w ? new Map([["kufi", w]]) : new Map();
      const r = await call({ items, destination: dest });
      expect(r.status, JSON.stringify(dest)).toBeGreaterThanOrEqual(400);
    }
    expect(create).not.toHaveBeenCalled();
  });
  it("refuses an order over 2kg abroad", async () => {
    intl = enabledFrance(); weights = new Map([["kufi", 1100]]);
    const r = await call({ items, destination: { country: "FR", service: "standard" } });
    expect(r.status).toBe(409);
    expect(create).not.toHaveBeenCalled();
  });
});
