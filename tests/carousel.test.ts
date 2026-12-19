import { describe, expect, it } from "vitest";
import { SIZES, TEMPLATES, validateDeck, type Deck } from "@/lib/carousel/spec";
import { catalogueResolver, renderSlidePng, zipStore } from "@/lib/carousel/render";

const slides: Deck["slides"] = [
  { template: "cover", headline: "What is in your shemagh?", kicker: "Product education", body: "A closer look.", image: "photo:al-mukallah-royal-black:1" },
  { template: "statement", headline: "Soft and breathable.", body: "Suitable for everyday wear." },
  { template: "steps", headline: "Four things to check", items: ["Material", "Size", "Finish", "Care"] },
  { template: "compare", headline: "Two kufis", columns: [{ title: "Masri banded", points: ["Flexible band"] }, { title: "Other", points: ["Check the fit"] }] },
  { template: "reminder", headline: "A short reminder to keep.", source: "Reference: to be supplied and checked by the founder", theme: "light" },
  { template: "photo", headline: "Embroidery detail", image: "photo:al-mukallah-royal-black:1" },
  { template: "cta", headline: "See the details", cta: "Explore" },
];

describe("carousel specification", () => {
  it("accepts a valid deck for each size", () => { for (const size of Object.keys(SIZES)) expect(validateDeck({ size, slides }).ok, size).toBe(true); expect(TEMPLATES).toHaveLength(7); });
  it("refuses bad decks with every problem listed", () => {
    const r = validateDeck({ size: "huge", slides: [{ template: "steps", headline: "x!" }, { template: "reminder", headline: "r" }, { template: "photo", headline: "p", image: "https://evil.example/x.jpg" }] });
    expect(r.ok).toBe(false); if (!r.ok) { const t = r.errors.join(" | "); expect(t).toMatch(/image size/); expect(t).toMatch(/at least 2 lines/); expect(t).toMatch(/must name its source/); expect(t).toMatch(/own product photographs/); expect(t).toMatch(/house style/); }
  });
  it("never accepts a remote or traversing image path", () => {
    for (const image of ["http://x.test/a.jpg", "/media/../../etc/passwd", "/etc/passwd", "file:///etc/passwd", "data:image/png;base64,AAAA"]) expect(validateDeck({ size: "instagram_square", slides: [{ template: "photo", headline: "p", image }] }).ok, image).toBe(false);
  });
  it("limits slide count and text length so layouts cannot overflow", () => {
    expect(validateDeck({ size: "instagram_square", slides: Array.from({ length: 11 }, () => ({ template: "statement", headline: "x" })) }).ok).toBe(false);
    expect(validateDeck({ size: "instagram_square", slides: [{ template: "statement", headline: "x".repeat(200) }] }).ok).toBe(false);
  });
});

describe("carousel rendering (real PNGs, local)", () => {
  const png = (b: Buffer) => ({ ok: b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a", w: b.readUInt32BE(16), h: b.readUInt32BE(20) });
  it("renders every layout at every size with the exact pixel dimensions", async () => {
    const { ImageResponse } = await import("next/og.js" as string);
    const cat = (await import("../data/catalogue.json")).default as unknown as { products?: { handle: string; images?: { file: string }[] }[] };
    const products = cat.products ?? (cat as unknown as { handle: string; images?: { file: string }[] }[]);
    for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
      const v = validateDeck({ size, slides }); if (!v.ok) throw new Error(v.errors.join());
      for (let i = 0; i < v.deck.slides.length; i++) {
        const b = await renderSlidePng(v.deck, i, { ImageResponse, resolve: catalogueResolver(products) });
        const p = png(b); expect(p.ok, `${size} #${i}`).toBe(true); expect([p.w, p.h]).toEqual([SIZES[size].width, SIZES[size].height]); expect(b.length).toBeGreaterThan(5000);
      }
    }
  }, 120_000);
  it("builds a valid ZIP (store) whose entries and CRCs read back", async () => {
    const { crc32 } = await import("node:zlib");
    const z = zipStore([{ name: "a.png", data: Buffer.from("hello") }, { name: "b.png", data: Buffer.from("world!") }]);
    expect(z.readUInt32LE(0)).toBe(0x04034b50); const end = z.length - 22; expect(z.readUInt32LE(end)).toBe(0x06054b50); expect(z.readUInt16LE(end + 10)).toBe(2);
    expect(z.readUInt32LE(14)).toBe(crc32(Buffer.from("hello")) >>> 0);
  });
});
