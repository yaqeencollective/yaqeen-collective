import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { cardImage, frameStyle, galleryOrder, hoverImage } from "@/lib/media-roles";
import { occasionVisible } from "@/lib/occasions";
import { resolveDeep, resolveTokens, shippingSettings } from "@/lib/settings";
import { optionSummary } from "@/lib/card";
import type { ProductImage } from "@/lib/commerce/types";

const img = (url: string, extra: Partial<ProductImage> = {}): ProductImage => ({ url, alt: url, ...extra });

describe("role-tagged media", () => {
  it("orders the gallery by role and keeps supplied order within a role", () => {
    const out = galleryOrder([img("flat", { role: "flat" }), img("detail", { role: "detail" }), img("front", { role: "front" }), img("worn", { role: "worn" }), img("untagged")]);
    expect(out.map((i) => i.url)).toEqual(["front", "worn", "detail", "flat", "untagged"]);
  });
  it("leads a card with front, falling back to worn, flat then anything", () => {
    expect(cardImage([img("d", { role: "detail" }), img("f", { role: "front" })])?.url).toBe("f");
    expect(cardImage([img("d", { role: "detail" }), img("w", { role: "worn" })])?.url).toBe("w");
    expect(cardImage([])).toBeUndefined();
  });
  it("offers a hover view only for a different, unframed worn/back/detail photograph", () => {
    const lead = img("p", { role: "front", framed: true });
    expect(hoverImage([lead], lead)).toBeUndefined();
    expect(hoverImage([lead, img("q", { role: "front", framed: true })], lead)).toBeUndefined();
    expect(hoverImage([lead, img("w", { role: "worn" })], lead)?.url).toBe("w");
  });
  it("never crops a framed poster, and contains tall flat-lays on their ground", () => {
    expect(frameStyle(img("p", { framed: true, fit: "contain" })).fit).toBe("cover");
    expect(frameStyle(img("m", { fit: "contain", ground: "#f7f7f5" }))).toMatchObject({ fit: "contain", ground: "#f7f7f5" });
    expect(frameStyle(img("x", { focal: { x: 30, y: 70 } })).objectPosition).toBe("30% 70%");
  });
  it("summarises only real choices", () => {
    const v = (o: Record<string, string>) => ({ availableForSale: true, selectedOptions: o }) as never;
    expect(optionSummary({ options: [{ name: "Size", values: ["54", "56", "62"] }], variants: [v({ Size: "54" }), v({ Size: "56" }), v({ Size: "62" })] } as never)).toBe("Sizes 54 to 62");
    expect(optionSummary({ options: [{ name: "Colour", values: ["White"] }], variants: [v({ Colour: "White" })] } as never)).toBeUndefined();
  });
});

describe("gifting and occasion launch gate", () => {
  const live = { availableForSale: true, tags: [] as string[] };
  it("hides empty, sold-out and coming-soon entries by default", () => {
    expect(occasionVisible({}, [])).toBe(false);
    expect(occasionVisible({}, [{ availableForSale: false }])).toBe(false);
    expect(occasionVisible({ soon: true }, [])).toBe(false);
    expect(occasionVisible({ soon: true }, [], true)).toBe(true);
  });
  it("shows a gift entry only with a validated, available product", () => {
    expect(occasionVisible({ gift: true }, [live])).toBe(false);
    expect(occasionVisible({ gift: true }, [{ availableForSale: true, tags: ["validated"] }])).toBe(true);
    expect(occasionVisible({}, [live])).toBe(true);
  });
});

describe("commercial configuration", () => {
  it("resolves tokens from the one settings source", () => {
    const s = { freeThresholdGBP: 75, ukStandardPriceGBP: 4.5 };
    expect(resolveTokens("Over {{freeThreshold}}, else {{ukStandardPrice}}", s)).toBe("Over £75, else £4.50");
    expect(resolveDeep({ a: ["{{freeThreshold}}"] }, s)).toEqual({ a: ["£75"] });
    expect(resolveTokens("{{unknown}}", s)).toBe("{{unknown}}");
  });
  it("has no literal threshold or UK price in copy or components", () => {
    const { freeThresholdGBP: t, ukStandardPriceGBP: u } = shippingSettings();
    const needles = [new RegExp(`£\\s?${t}(?![\\d.])`), new RegExp(`£\\s?${u.toFixed(2).replace(".", "\\.")}`), new RegExp(`\\b${t}\\s?(GBP|pounds)\\b`, "i")];
    const files: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|json)$/.test(n)) files.push(p);
      }
    };
    walk("src");
    files.push("data/content.json");
    files.push("data/site.json");
    const offenders = files.filter((f) => {
      const text = readFileSync(f, "utf8");
      return needles.some((re) => re.test(text.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n")));
    });
    expect(offenders).toEqual([]);
  });
});

describe("homepage refinement (round 2)", () => {
  it("keeps the occasions band off by default so collection imagery is not repeated", () => {
    const c = JSON.parse(readFileSync("data/content.json", "utf8"));
    const occ = c.config.sections.find((s: { type: string }) => s.type === "occasions");
    expect(occ?.enabled).toBe(false);
  });
  it("flags occasion collections so they stay out of category chips", () => {
    const cat = JSON.parse(readFileSync("data/catalogue.json", "utf8"));
    const flagged = (cat.collections as { handle: string; occasion?: boolean }[]).filter((c) => c.occasion);
    expect(flagged.length).toBeGreaterThan(0);
    expect(flagged.every((c) => !["signature-shemaghs", "saudi-thobes", "kufis"].includes(c.handle))).toBe(true);
  });
});

describe("critique round (Step 10)", () => {
  it("shows no review aggregate unless genuine reviews are imported", () => {
    const sections = readFileSync("src/components/sections/index.tsx", "utf8");
    const pdp = readFileSync("src/app/products/[handle]/page.tsx", "utf8");
    expect(sections).toMatch(/if \(!all\.length\) return null/);
    expect(pdp).toMatch(/productStats\.count > 0 &&/);   // a product shows a rating only when it has its own genuine reviews
    // the only reader of data/reviews.json: the fixture override is refused on the production deployment
    const source = readFileSync("src/lib/reviews-source.ts", "utf8");
    expect(source).toContain('VERCEL_ENV !== "production"');
    expect(source).toContain("data/reviews.json");
  });
  it("offers an email order path instead of a failing button when checkout is not live", () => {
    const src = readFileSync("src/components/checkout-action.tsx", "utf8");
    expect(src).toMatch(/if \(!live\)/);
    expect(src).toMatch(/mailto:/);
  });
  it("lists every category in the primary navigation", () => {
    const c = JSON.parse(readFileSync("data/content.json", "utf8"));
    const labels = c.config.nav.links.map((l: { label: string }) => l.label);
    expect(labels).toContain("Prayer essentials");
  });
});

describe("accessibility audit (Step 11)", () => {
  it("search results do not nest a link inside an option", () => {
    const src = readFileSync("src/components/search-overlay.tsx", "utf8");
    expect(src).not.toMatch(/<li[^>]*role="option"/);
    expect(src).toMatch(/<Link[\s\S]{0,80}role="option"/);
  });
  it("overlays hand focus back to what opened them", () => {
    for (const f of ["nav", "bag-drawer", "search-overlay"]) {
      expect(readFileSync(`src/components/${f}.tsx`, "utf8")).toMatch(/onCloseAutoFocus=\{rf\.onCloseAutoFocus\}/);
    }
  });
  it("icon-only links carry an accessible name", () => {
    expect(readFileSync("src/components/bag-drawer.tsx", "utf8")).toMatch(/aria-label=\{suggestion\.title\}/);
  });
  it("bag steppers and footer links meet the 44px mobile target", () => {
    expect(readFileSync("src/components/bag-line.tsx", "utf8")).toMatch(/h-11 w-11 items-center justify-center text-silver/);
    expect(readFileSync("src/app/layout.tsx", "utf8")).toMatch(/inline-flex min-h-11 items-center text-meta/);
  });
});

describe("type and spacing system (Step 12)", () => {
  const all: string[] = [];
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx$/.test(n)) all.push(p); } };
  walk("src");
  it("hand-sizes no text below 14px outside the named roles", () => {
    const bad = all.filter((f) => /text-\[(9|1[0-3])(\.\d)?px\]/.test(readFileSync(f, "utf8")) && !f.endsWith("nav.tsx"));
    expect(bad).toEqual([]); // the bag-count badge in nav.tsx is the only numeric exception
  });
  it("uses weight 600 only for buttons and the hero, never for list or card text", () => {
    const offenders = all.filter((f) => /font-(semibold|bold)/.test(readFileSync(f, "utf8")) && !/(button\.ts|sections\/index|logo|nav\.tsx)/.test(f));
    expect(offenders).toEqual([]);
  });
  it("defines the spacing and type role tokens", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const t of ["--space-section", "--space-head", "--space-block", "--text-meta", "--text-ui", "--text-row", "--text-fine"]) expect(css).toContain(t);
  });
  it("keeps hyphenated product names whole", () => {
    expect(readFileSync("src/components/ui/nb.tsx", "utf8")).toMatch(/whitespace-nowrap/);
  });
});
