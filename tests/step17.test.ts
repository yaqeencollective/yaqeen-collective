import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Static guards for the Step 17 interaction patterns (DESIGN.md section 13.9). Browser behaviour: `npm run e2e -- step17`. */
const root = join(__dirname, "..", "src");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const css = read("app/globals.css");

describe("step 17 interaction patterns", () => {
  it("Pan only runs for a fine pointer that has not asked for reduced motion", () => {
    const s = read("components/ui/pan.tsx");
    expect(s).toContain("(hover: hover) and (pointer: fine)");
    expect(s).toContain("prefers-reduced-motion");
  });
  it("scroll-driven word reveal and depth are guarded by @supports and reduced motion", () => {
    expect(css).toMatch(/@supports \(animation-timeline: view\(\)\)[\s\S]*\.scroll-word/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.scroll-word/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.depth-a/);
  });
  it("collection tiles never scale or crop photography for depth (translate only)", () => {
    const block = css.slice(css.indexOf(".depth-a"), css.indexOf("/* Product page information"));
    expect(block).not.toMatch(/scale\(|scale:/);
  });
  it("the shop reflow is FLIP, with reduced motion respected and no leftover transforms", () => {
    const s = read("components/shop-browser.tsx");
    expect(s).toContain("data-flip");
    expect(s).toContain("prefers-reduced-motion");
    expect(s).toMatch(/\.animate\(/);
  });
  it("scroll memory detects forward navigation by click, not popstate, and restores instantly", () => {
    const s = read("components/scroll-memory.tsx");
    expect(s).toContain('behavior: "instant"');
    expect(s).not.toContain('addEventListener("popstate"');
    expect(read("app/layout.tsx")).toContain("<ScrollMemory />");
  });
  it("prerendered routes carry no loading.tsx (it reintroduces the no-JS skeleton)", () => {
    for (const r of ["app/shop", "app/collections/[handle]", "app/products/[handle]"]) {
      expect(existsSync(join(root, r, "loading.tsx")), r).toBe(false);
    }
  });
  it("the product title reveal is time-based words, and the swatch ring draws in with CSS", () => {
    expect(read("app/products/[handle]/page.tsx")).toContain("<Words");
    expect(read("components/purchase-panel.tsx")).toContain("ring-in");
    expect(css).toContain("@keyframes ring-in");
  });
  it("the hero picks its cut by screen shape (orientation), never a width breakpoint, so the model stays in frame", () => {
    const s = read("components/ui/hero-video.tsx");
    expect(s).toContain("(orientation: portrait)");
    expect(s).toContain('media="(orientation: landscape)"'); // poster is a <picture>: one frame downloaded, chosen by orientation
    expect(s).not.toMatch(/max-width: 767px|md:hidden|hidden md:block/);
  });
});
