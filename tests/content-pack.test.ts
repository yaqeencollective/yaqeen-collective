import { describe, expect, it } from "vitest";
import { CONTENT_PACK_SCHEMA, contentPackPrompt, contentStatusOf, sanitisePack, checkEntry, type CatalogueItem, type Pack } from "../src/lib/agents/content-pack";
import { validate } from "../src/lib/ai/schema";

const item = (o: Partial<CatalogueItem> = {}): CatalogueItem => ({ handle: "white-thobe", title: "White thobe", subtitle: "Ad-Daffa", type: "Thobe", summary: "A breathable cotton blend thobe.", specs: "Fabric: cotton blend", highlights: null, status: "purchasable", images: 2, ...o });
const cat = [item(), item({ handle: "kufi", title: "Masri kufi", status: "showcase", images: 1 }), item({ handle: "djellaba", title: "Djellaba", status: "coming_soon", images: 0 })];
const cta = (type = "explore", text = "See the details") => ({ type, text });
const day = (o: object = {}) => ({ day: "mon", channel: "instagram", format: "reel", product_handle: "white-thobe", hook: "Quiet confidence starts here", caption: "A white thobe cut for the masjid and everyday wear.", audience: "Men dressing for Jumu'ah", objective: "educate", assets: ["photo:white-thobe:1"], cta: cta(), ...o });
const video = (o: object = {}) => ({ title: "One thobe, three moments", product_handle: "white-thobe", hook: "Watch it move", beats: ["Fold", "Wear", "Walk"], on_screen_text: ["Designed with intention"], footage_needed: "Vertical close-up of the fabric and a walking shot", audience: "New customers", objective: "acquire", assets: ["site:hero-loop"], cta: cta(), ...o });
const car = (o: object = {}) => ({ title: "How to choose a thobe", product_handle: "white-thobe", hook: "Three things to look for", slides: Array.from({ length: 4 }, (_, i) => ({ headline: `Point ${["one", "two", "three", "four"][i]}`, body: "Fabric, cut and finish." })), audience: "First-time buyers", objective: "educate", assets: ["photo:white-thobe:2"], cta: cta(), ...o });
const pack = (o: Partial<Pack> = {}): Pack => ({
  days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => day({ day: d })), videos: [video(), video({ title: "Kufi detail" , product_handle: "kufi", assets: ["photo:kufi:1"] })],
  carousels: [car(), car({ title: "Kufi guide", product_handle: "kufi", assets: ["photo:kufi:1"] })], education: [{ product_handle: "white-thobe", point: "The fabric is a cotton blend." }], ...o,
});

describe("content status", () => {
  it("never calls uncounted stock available", () => {
    expect(contentStatusOf({ lifecycle: "live", purchasable: true, countedUnits: 0 })).toBe("showcase");
    expect(contentStatusOf({ lifecycle: "live", purchasable: true, countedUnits: 4 })).toBe("purchasable");
    expect(contentStatusOf({ lifecycle: "coming_soon", purchasable: false, countedUnits: 9 })).toBe("coming_soon");
    expect(contentStatusOf({ lifecycle: "live", purchasable: false, countedUnits: 9 })).toBe("coming_soon");
  });
});

describe("content pack rules", () => {
  it("accepts a clean pack unchanged", () => {
    const s = sanitisePack(pack(), cat);
    expect(s.dropped).toEqual([]); expect(s.ok).toBe(true); expect(s.pack.days).toHaveLength(7);
  });
  it("drops unknown products and unknown assets, one entry at a time", () => {
    const s = sanitisePack(pack({ days: [...pack().days.slice(0, 6), day({ day: "sun", product_handle: "gold-cape" })], videos: [video(), video({ assets: ["photo:white-thobe:9"] }), video({ title: "Kufi detail two", product_handle: "kufi", assets: ["photo:kufi:1"] })] }), cat);
    expect(s.pack.days).toHaveLength(6); expect(s.pack.videos).toHaveLength(2); expect(s.dropped.join()).toMatch(/unknown (product|asset)/);
  });
  it("rejects hype, dashes, emoji, prices, offers and availability or delivery claims", () => {
    for (const bad of ["Buy now!", "Calm — simple", "Only £24 today", "10% off this week", "In stock and selling fast", "Free delivery on this", "Pre-order yours \u{1F680}"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "")).not.toEqual([]);
    }
  });
  it("rejects figures that are not in the product copy, accepts those that are", () => {
    expect(checkEntry(day({ caption: "Made from 340gsm fabric for winter." }) as never, cat, "cotton blend").join()).toMatch(/figure/);
    expect(checkEntry(day({ caption: "Made from 100% cotton blend for winter." }) as never, cat, "100% cotton blend").join()).not.toMatch(/figure/);
  });
  it("rejects religious references that are not already in the product copy", () => {
    expect(checkEntry(day({ caption: "As the Prophet taught, dress with dignity." }) as never, cat, "").join()).toMatch(/religious/);
    expect(checkEntry(day({ caption: "A quiet piece for prayer." }) as never, cat, "").join()).not.toMatch(/religious/);
  });
  it("gates calls to action by product status", () => {
    expect(checkEntry(day({ cta: cta("shop", "Shop the thobe") }) as never, cat, "")).toEqual([]);
    expect(checkEntry(day({ product_handle: "kufi", assets: ["photo:kufi:1"], cta: cta("shop", "Shop the kufi") }) as never, cat, "").join()).toMatch(/not purchasable|buy/);
    expect(checkEntry(day({ product_handle: "kufi", assets: ["photo:kufi:1"], cta: cta("explore", "Order the kufi") }) as never, cat, "").join()).toMatch(/buy/);
    expect(checkEntry(day({ product_handle: "djellaba", assets: ["site:brand-mark"], cta: cta("explore") }) as never, cat, "").join()).toMatch(/waitlist/);
    expect(checkEntry(day({ product_handle: "djellaba", assets: ["site:brand-mark"], cta: cta("waitlist", "Join the waiting list") }) as never, cat, "")).toEqual([]);
  });
  it("fails the whole pack only when too little survives", () => {
    const s = sanitisePack(pack({ days: pack().days.map((d) => ({ ...d, caption: "Only £10 today" })) }), cat);
    expect(s.ok).toBe(false);
  });
  it("sends the catalogue as untrusted data with status and photo counts, and the schema is strict", () => {
    const p = contentPackPrompt(cat);
    expect(p.untrusted[0].label).toBe("catalogue"); expect(p.untrusted[0].text).toMatch(/status: showcase/); expect(p.untrusted[0].text).toMatch(/photos: 2/);
    expect(validate(CONTENT_PACK_SCHEMA, JSON.parse(JSON.stringify(pack())))).toEqual([]);
    expect(validate(CONTENT_PACK_SCHEMA, { ...pack(), days: Array.from({ length: 8 }, () => day()) })).not.toEqual([]);
    expect(validate(CONTENT_PACK_SCHEMA, { ...pack(), videos: [video({ extra: 1 })] })).not.toEqual([]);
  });
});
