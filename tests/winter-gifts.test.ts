import { describe, expect, it } from "vitest";
import { localProvider } from "@/lib/commerce/adapters/local";
import { availabilityOf, productAvailability, variantAvailability } from "@/lib/availability";
import { giftConfig, normalizeGiftConfig } from "@/lib/gifts/config";
import { bundleDemand, cleanMessage, evaluateSelection, mergeDemand, presetToSelection, smallestFittingBox, stockShortfalls } from "@/lib/gifts/engine";
import { validateWaitlist } from "@/lib/waitlist";
import type { Product } from "@/lib/commerce/types";

const base = { flag: true } as const;

describe("availability states", () => {
  it("a product that has never launched is never Sold out", () => {
    for (const lifecycle of ["concept", "coming_soon", "launching_soon"] as const) {
      const a = availabilityOf({ lifecycle, flag: false, inventory: 0 });
      expect(a.state).not.toBe("sold_out");
      expect(a.canPurchase).toBe(false);
      expect(a.canRegisterInterest).toBe(true);
    }
    expect(availabilityOf({ lifecycle: "coming_soon", flag: false }).label).toBe("Coming soon");
    expect(availabilityOf({ lifecycle: "launching_soon", flag: false }).label).toBe("Launching soon");
  });
  it("live products: in stock, low stock, sold out", () => {
    expect(availabilityOf({ ...base }).state).toBe("in_stock");
    expect(availabilityOf({ ...base, inventory: 40 }).state).toBe("in_stock");
    expect(availabilityOf({ ...base, inventory: 3 })).toMatchObject({ state: "low_stock", remaining: 3, canPurchase: true });
    expect(availabilityOf({ ...base, inventory: 5, lowStockThreshold: 5 }).state).toBe("low_stock");
    expect(availabilityOf({ ...base, inventory: 0 }).state).toBe("sold_out");
    expect(availabilityOf({ flag: false }).state).toBe("sold_out");
  });
  it("pre-order exists only when explicitly enabled, and only for live products", () => {
    expect(availabilityOf({ flag: true, inventory: 0 }).state).toBe("sold_out");
    expect(availabilityOf({ flag: true, inventory: 0, preorderEnabled: true })).toMatchObject({ state: "preorder", canPurchase: true });
    expect(availabilityOf({ lifecycle: "coming_soon", flag: false, preorderEnabled: true }).state).toBe("coming_soon");
  });
  it("a live product whose purchasing is not enabled reads Launching soon, never Sold out or buyable", () => {
    const a = availabilityOf({ lifecycle: "live", purchasable: false, flag: true, inventory: 10 });
    expect(a).toMatchObject({ state: "launching_soon", canPurchase: false });
  });
  it("legacy products (no lifecycle) behave exactly as before", async () => {
    const p = (await localProvider.getProduct("black-saudi-thobe-ad-daffa"))!;
    expect(variantAvailability(p, p.variants[0]).state).toBe("sold_out");
    expect(variantAvailability(p, p.variants[1]).state).toBe("in_stock");
    expect(productAvailability(p).state).toBe("in_stock");
  });
  it("the shipped winter products are Coming soon and cannot be bought", async () => {
    const p = (await localProvider.getProduct("heavyweight-moroccan-djellaba"))!;
    expect(productAvailability(p)).toMatchObject({ state: "coming_soon", canPurchase: false });
    expect(p.variants).toHaveLength(15);
    expect(p.provisionalPrice).toMatchObject({ min: { amount: "54.99" }, max: { amount: "59.99" } });
  });
});

describe("gift engine", async () => {
  const products = await localProvider.getProducts();
  const config = giftConfig();
  const v = (handle: string, match: (t: string) => boolean = () => true) => products.find((p) => p.handle === handle)!.variants.find((x) => match(x.title))!.id;
  // A live-purchasing copy of the config + catalogue for testing the buyable path (the shipped one is deliberately off).
  const liveConfig = { ...config, purchasingEnabled: true, boxes: config.boxes.map((b) => ({ ...b, purchasable: true })) };
  const liveProducts: Product[] = products.map((p) => ({ ...p, lifecycle: undefined, purchasable: undefined, variants: p.variants.map((x) => ({ ...x, availableForSale: true })) }));
  const lv = (handle: string, match: (t: string) => boolean = () => true) => liveProducts.find((p) => p.handle === handle)!.variants.find((x) => match(x.title))!.id;

  it("ships with purchasing off and every box un-purchasable", () => {
    expect(config.purchasingEnabled).toBe(false);
    expect(config.boxes.every((b) => !b.purchasable && !b.measured)).toBe(true);
    expect(config.tiers).toEqual([]);
  });

  it("prices a selection from the catalogue and updates with the pieces", () => {
    const ev = evaluateSelection({ boxId: "large", items: [{ variantId: lv("white-saudi-thobe-ad-daffa", (t) => t === "58"), quantity: 1 }, { variantId: lv("masri-banded-kufi-white"), quantity: 1 }] }, liveProducts, liveConfig);
    expect(ev.valid).toBe(true);
    expect(ev.pricing.componentsPence).toBe(2999 + 1499);
    expect(ev.pricing.totalPence).toBe(4498);
    expect(ev.pricing.savingPence).toBe(0); // no saving is shown unless a tier is configured
    expect(ev.capacity).toEqual({ used: 7, max: 16, fits: true });
    expect(ev.canAddToBag).toBe(true);
  });

  it("shows a saving only when a bundle tier is configured, computed against separate prices", () => {
    const tiered = { ...liveConfig, tiers: [{ minItems: 3, percent: 10 }] };
    const items = [lv("masri-banded-kufi-white"), lv("al-mukallah-royal-black"), lv("premium-hardcover-quran-medium")].map((variantId) => ({ variantId, quantity: 1 }));
    const two = evaluateSelection({ boxId: "medium", items: items.slice(0, 2) }, liveProducts, tiered);
    const three = evaluateSelection({ boxId: "medium", items }, liveProducts, tiered);
    expect(two.pricing.savingPence).toBe(0);
    expect(three.pricing.componentsPence).toBe(1499 + 2499 + 1999);
    expect(three.pricing.savingPence).toBe(Math.round((1499 + 2499 + 1999) * 0.1));
    expect(three.pricing.totalPence).toBe(three.pricing.componentsPence - three.pricing.savingPence);
  });

  it("refuses combinations that cannot physically fit and suggests the box that does", () => {
    const items = [lv("white-saudi-thobe-ad-daffa", (t) => t === "58"), lv("heavyweight-moroccan-djellaba", (t) => t.startsWith("Obsidian Black / M")), lv("premium-hardcover-quran-medium")].map((variantId) => ({ variantId, quantity: 1 }));
    const ev = evaluateSelection({ boxId: "medium", items }, liveProducts, liveConfig);
    expect(ev.valid).toBe(false);
    expect(ev.capacity.fits).toBe(false);
    expect(ev.errors.join(" ")).toMatch(/does not fit/);
    expect(smallestFittingBox(liveConfig, ev.capacity.used, 3)?.id).toBe("grand");
    expect(evaluateSelection({ boxId: "grand", items }, liveProducts, liveConfig).valid).toBe(true);
  });

  it("enforces per-category limits, quantities and unknown ids", () => {
    const quran = lv("premium-hardcover-quran-medium");
    expect(evaluateSelection({ boxId: "large", items: [{ variantId: quran, quantity: 2 }] }, liveProducts, liveConfig).errors.join()).toMatch(/one quran/i);
    expect(evaluateSelection({ boxId: "large", items: [{ variantId: "nope", quantity: 1 }] }, liveProducts, liveConfig).valid).toBe(false);
    expect(evaluateSelection({ boxId: "large", items: [{ variantId: quran, quantity: -1 }] }, liveProducts, liveConfig).valid).toBe(false);
    expect(evaluateSelection({ boxId: "ghost", items: [{ variantId: quran, quantity: 1 }] }, liveProducts, liveConfig).valid).toBe(false);
    expect(evaluateSelection({ boxId: "large", items: [] }, liveProducts, liveConfig).valid).toBe(false);
    expect(evaluateSelection(null, liveProducts, liveConfig).valid).toBe(false);
    // The prayer mat that is not a gift component (pocket mat) cannot be smuggled in.
    expect(evaluateSelection({ boxId: "large", items: [{ variantId: lv("portable-pocket-prayer-mat"), quantity: 1 }] }, liveProducts, liveConfig).errors.join()).toMatch(/cannot go in a gift box/);
  });

  it("cannot be added to a bag while any part is upcoming, even with the master switch on", () => {
    const ev = evaluateSelection({ boxId: "large", items: [{ variantId: v("premium-hardcover-quran-medium"), quantity: 1 }, { variantId: v("masri-banded-kufi-white"), quantity: 1 }] }, products, liveConfig);
    expect(ev.valid).toBe(true);
    expect(ev.blockers.map((b) => b.reason)).toEqual(["Coming soon"]);
    expect(ev.canAddToBag).toBe(false);
    expect(ev.pricing.provisional).toBe(true);
  });

  it("cannot be added to a bag with the shipped config, even when every part is live", () => {
    const ev = evaluateSelection({ boxId: "large", items: [{ variantId: lv("masri-banded-kufi-white"), quantity: 1 }] }, liveProducts, config);
    expect(ev.valid).toBe(true);
    expect(ev.canAddToBag).toBe(false);
  });

  it("cleans and bounds the gift message", () => {
    expect(cleanMessage("  For Ahmed\n\nEid Mubarak\u0000  ", 240).text).toBe("For Ahmed Eid Mubarak");
    expect(cleanMessage("x".repeat(300), 240).error).toMatch(/240/);
    expect(cleanMessage(42 as unknown, 240).error).toBeTruthy();
    const ev = evaluateSelection({ boxId: "large", items: [{ variantId: lv("masri-banded-kufi-white"), quantity: 1 }], message: "<b>hi</b>\r\nthere" }, liveProducts, liveConfig);
    expect(ev.message).toBe("<b>hi</b> there"); // stored as text; rendering escapes it
  });

  it("shared SKU demand: a shemagh alone and in a box draw on the same variant", () => {
    const shem = lv("al-mukallah-royal-black");
    const ev = evaluateSelection({ boxId: "large", items: [{ variantId: shem, quantity: 1 }] }, liveProducts, liveConfig);
    const demand = mergeDemand(bundleDemand(ev, 2), new Map([[shem, 1]]));
    expect(demand.get(shem)).toBe(3);
  });

  it("stock shortfalls use merged demand against tracked inventory and block unavailable parts", () => {
    const shem = lv("al-mukallah-royal-black");
    const tracked = liveProducts.map((p) => p.handle === "al-mukallah-royal-black" ? { ...p, variants: p.variants.map((x) => ({ ...x, inventory: 2 })) } : p);
    expect(stockShortfalls(new Map([[shem, 2]]), tracked)).toEqual([]);
    expect(stockShortfalls(new Map([[shem, 3]]), tracked)[0]).toMatchObject({ available: 2, reason: "not enough in stock" });
    expect(stockShortfalls(new Map([[v("heavyweight-moroccan-djellaba"), 1]]), products)[0].reason).toBe("coming soon");
    expect(stockShortfalls(new Map([["ghost", 1]]), products)[0].reason).toBe("no longer available");
  });

  it("resolves every live preset against the catalogue, with upcoming parts reported by availability, never guessed", () => {
    for (const preset of config.presets.filter((p) => p.status === "live")) {
      const { selection, unresolved } = presetToSelection(preset, products);
      expect(unresolved, preset.key).toEqual([]);
      const ev = evaluateSelection(selection, products, config);
      expect(ev.valid, `${preset.key}: ${ev.errors.join()}`).toBe(true);
      expect(ev.capacity.fits).toBe(true);
    }
    expect(presetToSelection({ ...config.presets[0], items: [{ category: "quran", options: { Colour: "Purple" } }] }, products).unresolved).toEqual(["quran"]);
  });

  it("normalises dashboard-supplied config safely: bad rows dropped, purchasing off unless exactly true", () => {
    const c = normalizeGiftConfig({ purchasingEnabled: "yes", boxes: [{ id: "A B", title: "x" }, { id: "ok", title: "Ok", capacityUnits: 9999, purchasable: "true" }], tiers: [{ minItems: 3, percent: 90 }, { minItems: 1, percent: 5 }], presets: [{ key: "k", title: "K", boxId: "ok", items: [{ category: "bogus" }] }] });
    expect(c.purchasingEnabled).toBe(false);
    expect(c.boxes).toHaveLength(1);
    expect(c.boxes[0]).toMatchObject({ capacityUnits: 200, purchasable: false });
    expect(c.tiers).toEqual([{ minItems: 2, percent: 5 }, { minItems: 3, percent: 40 }]);
    expect(c.presets[0].items).toEqual([]);
    expect(normalizeGiftConfig(undefined).boxes).toEqual([]);
  });
});

describe("waiting list validation", async () => {
  const products = await localProvider.getProducts();
  const config = giftConfig();
  const dj = "heavyweight-moroccan-djellaba";

  it("accepts a product registration with colour and size, canonicalised from the catalogue", () => {
    const r = validateWaitlist({ email: " Ayesha@Example.invalid ", productHandle: dj, colour: "desert taupe", size: "xl", consent: true, source: "winter" }, products, config);
    expect(r.ok && r.record).toMatchObject({ email: "ayesha@example.invalid", colour: "Desert Taupe", size: "XL", consent: true, kind: "product", productTitle: "Heavyweight Moroccan Djellaba" });
  });
  it("rejects bad email, unknown product, unplanned colour or size, and live products", () => {
    expect(validateWaitlist({ email: "nope", productHandle: dj }, products, config).ok).toBe(false);
    expect(validateWaitlist({ email: "a@b.co", productHandle: "ghost" }, products, config).ok).toBe(false);
    expect(validateWaitlist({ email: "a@b.co", productHandle: dj, colour: "Pink" }, products, config).ok).toBe(false);
    expect(validateWaitlist({ email: "a@b.co", productHandle: dj, size: "XXXL" }, products, config).ok).toBe(false);
    expect(validateWaitlist({ email: "a@b.co", productHandle: "masri-banded-kufi-white" }, products, config)).toMatchObject({ ok: false });
  });
  it("marketing consent is never implied", () => {
    const r = validateWaitlist({ email: "a@b.co", productHandle: dj, consent: "true" }, products, config);
    expect(r.ok && r.record.consent).toBe(false);
  });
  it("accepts an upcoming gift box selection and stores what the server resolved", () => {
    const id = (h: string, t: (x: string) => boolean) => products.find((p) => p.handle === h)!.variants.find((x) => t(x.title))!.id;
    const r = validateWaitlist({ email: "a@b.co", source: "gifts", gift: { boxId: "large", presetKey: "royal", items: [{ variantId: id("premium-hardcover-quran-medium", (t) => t === "Black"), quantity: 1 }, { variantId: id("turkish-prayer-mat", (t) => t === "Ivory"), quantity: 1 }], message: "Eid Mubarak" } }, products, config);
    expect(r.ok && r.record.gift).toMatchObject({ boxId: "large", presetKey: "royal", message: "Eid Mubarak", capacityUsed: 6, capacityMax: 16, provisionalTotalPence: 1999 + 2499 });
    expect(r.ok && r.record.dedupeKey).toMatch(/^gift:/);
  });
  it("refuses a gift selection that cannot fit", () => {
    const id = (h: string, t: (x: string) => boolean) => products.find((p) => p.handle === h)!.variants.find((x) => t(x.title))!.id;
    const r = validateWaitlist({ email: "a@b.co", gift: { boxId: "medium", items: [{ variantId: id("heavyweight-moroccan-djellaba", () => true), quantity: 1 }, { variantId: id("white-saudi-thobe-ad-daffa", () => true), quantity: 1 }] } }, products, config);
    expect(r.ok).toBe(false);
  });
  it("is idempotent per person and request via the dedupe key", () => {
    const a = validateWaitlist({ email: "a@b.co", productHandle: dj, colour: "Obsidian Black", size: "M" }, products, config);
    const b = validateWaitlist({ email: "a@b.co", productHandle: dj, colour: "obsidian black", size: "m" }, products, config);
    expect(a.ok && b.ok && a.record.dedupeKey === b.record.dedupeKey).toBe(true);
  });
});
