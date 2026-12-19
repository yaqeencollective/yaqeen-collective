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
  it("rejects spelled-out figures that are not in the product copy, but not structural counts", () => {
    for (const bad of ["Pressed and ready in five minutes", "Two layers of cotton", "A five-minute fold", "Twenty four hours of comfort", "Half an hour to get ready", "Double-stitched seams", "Twice as durable"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "cotton blend").join(), bad).toMatch(/spelled-out figure|superlative/);
    }
    for (const ok of ["Three things to look for", "One thobe, three moments", "Point one: fabric", "Four details worth knowing"]) {
      expect(checkEntry(day({ caption: ok }) as never, cat, "cotton blend").join(), ok).not.toMatch(/spelled-out/);
    }
    expect(checkEntry(day({ caption: "Two layers of cotton" }) as never, cat, "A two layer cotton weave").join()).not.toMatch(/spelled-out/);
  });
  it("rejects unsubstantiated superlatives and comparisons unless the product copy says them", () => {
    for (const bad of ["The finest thobe you will own", "Our best cut yet", "The most comfortable choice", "Softer than anything else", "Lasts longer", "A better fit than most", "The only thobe you need", "Unrivalled quality", "Guaranteed to last"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "cotton blend").join(), bad).toMatch(/superlative/);
    }
    for (const ok of ["A thobe cut for everyday wear", "Rather than a trend, a staple", "Breathable cotton blend"]) {
      expect(checkEntry(day({ caption: ok }) as never, cat, "cotton blend").join(), ok).not.toMatch(/superlative/);
    }
    expect(checkEntry(day({ caption: "The finest cotton, simply cut" }) as never, cat, "woven from the finest cotton").join()).not.toMatch(/superlative/);
  });
  it("rejects implied social proof, even if the product copy mentions it", () => {
    for (const bad of ["Customers love the drape", "Loved by thousands", "Our customers keep coming back", "Five-star fabric", "A fan favourite", "Join the many who trust it, rated highly", "Read the reviews", "Trending this week", "Our bestseller"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "customers love it reviews rated popular").join(), bad).toMatch(/reviews, ratings or popularity/);
    }
    expect(checkEntry(day({ caption: "A quiet piece for prayer" }) as never, cat, "").join()).not.toMatch(/popularity/);
  });
  it("rejects invented first-person and people claims", () => {
    for (const bad of ["I wore this to Jumu'ah", "I'm obsessed with the cut", "In my experience it holds up", "We tested it for a month", "We've worn it every day", "Our founder wears it daily", "Our tailors cut each one", "Personally, I prefer it"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "").join(), bad).toMatch(/first-person|who makes or tested/);
    }
    for (const ok of ["We chose a breathable cotton blend", "Designed with intention, worn with purpose", "Wear it to the masjid"]) {
      expect(checkEntry(day({ caption: ok }) as never, cat, "cotton blend").join(), ok).not.toMatch(/first-person|who makes/);
    }
  });
  it("rejects material and provenance claims the product copy does not make", () => {
    for (const bad of ["Handmade in Morocco", "Pure Egyptian cotton", "Sustainably made", "Wrinkle-free all day", "Soft linen weave"]) {
      expect(checkEntry(day({ caption: bad }) as never, cat, "cotton blend").join(), bad).toMatch(/material or provenance|superlative/);
    }
    expect(checkEntry(day({ caption: "A linen blend" }) as never, cat, "a linen blend thobe").join()).not.toMatch(/material or provenance/);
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

describe("b2b marketing concepts (19 Dec 2026)", () => {
  const items = [{ handle: "al-sitr", title: "Al Sitr Shemagh", subtitle: null, type: "shemagh", summary: "A cotton shemagh.", status: "purchasable" as const, images: 2 }];
  const base = { days: [], videos: [], carousels: [], education: [] };
  it("keeps a grounded concept and drops ones that claim, price, name unknown products or invent popularity", () => {
    const good = { segment: "nikah_wedding", product_handle: "al-sitr", hook: "A gift worth keeping", concept: "A boxed shemagh as a keepsake for the groom's family.", angle: "Families often want something lasting to mark the day.", ask: "A private quote for your guests" };
    const r = sanitisePack({ ...base, b2b: [good, { ...good, concept: "Boxes from £20 for every guest." }, { ...good, product_handle: "made-up" }, { ...good, angle: "Customers love it and thousands of masjids buy it." }, { ...good, hook: "Best shemagh ever!" }] } as never, items);
    expect(r.pack.b2b).toHaveLength(1); expect(r.dropped.filter((d) => d.startsWith("b2b")).length).toBe(4);
  });
  it("the prompt asks for B2B concepts with no prices, stock or delivery claims", () => { expect(contentPackPrompt(items).user).toMatch(/b2b: two or three marketing concepts[\s\S]*No prices, no offers/); });
});
