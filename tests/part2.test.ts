import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("Part 2 stress-test regressions (Step 16)", () => {
  it("fixed bottom surfaces respect the iPhone home-indicator safe area", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("env(safe-area-inset-bottom)");
    expect(read("src/components/purchase-panel.tsx")).toContain("safe-bottom"); // pinned buy bar
    expect(read("src/components/bag-drawer.tsx")).toMatch(/safe-bottom|safe-area-inset-bottom/);
  });

  it("the page stays tappable while a View Transition paints (only the captured header group is not)", () => {
    expect(read("src/app/globals.css")).toMatch(/::view-transition \{ pointer-events: none; \}/);
  });

  it("the checkout API validates and re-prices before it consults payments, so bad requests are 400 even when Stripe is not connected", () => {
    const s = read("src/app/api/checkout/route.ts");
    expect(s.indexOf("buildCheckoutLines")).toBeGreaterThan(-1);
    expect(s.indexOf("buildCheckoutLines")).toBeLessThan(s.indexOf("getStripeServer()"));
  });

  it("a fresh search open always starts empty, even when it interrupts the previous close", () => {
    expect(read("src/components/search-overlay.tsx")).toMatch(/if \(open !== wasOpen\)/);
  });

  it("the fixture catalogue and fixture reviews are refused on the production deployment", () => {
    expect(read("src/lib/commerce/index.ts")).toContain('VERCEL_ENV !== "production"');
    expect(read("src/lib/reviews-source.ts")).toContain('VERCEL_ENV !== "production"');
  });

  it("the menu footer wraps at large text sizes and the hero fits short landscape screens", () => {
    expect(read("src/components/nav.tsx")).toMatch(/flex flex-wrap items-center justify-between/);
    expect(read("src/components/sections/index.tsx")).toContain("[@media(max-height:480px)]:pt-24");
  });

  it("the hero poster downloads one frame per orientation", () => {
    const s = read("src/components/ui/hero-video.tsx");
    expect(s).toContain("<picture>");
    expect(s).not.toMatch(/priority/); // no preload of both frames
  });
});

describe("fixed descendants (regression: pinned buy bar sat mid-page on phones)", () => {
  it("entrance animations that wrap the purchase panel do not fill forwards (a filled transform animation re-parents position: fixed)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const rule = css.match(/\.pdp-in \{[^}]*\}/)![0];
    expect(rule).toContain("backwards");
    expect(rule).not.toMatch(/\bboth\b|forwards/);
  });
});
