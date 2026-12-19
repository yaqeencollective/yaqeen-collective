import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Static guards for the Step 13/14 motion system (DESIGN.md section 13). The browser behaviour is covered by `npm run e2e`. */
const root = join(__dirname, "..", "src");
const read = (p: string) => readFileSync(join(root, p), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts|css)$/.test(f)) out.push(p);
  }
  return out;
}
const sources = walk(root).map((p) => ({ p: p.slice(root.length + 1), s: readFileSync(p, "utf8") }));
const css = read("app/globals.css");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");

describe("motion tokens", () => {
  it("defines the easing and duration tokens", () => {
    for (const t of ["--ease-out", "--ease-in-out", "--ease-drawer", "--ease-cine", "--ease-spring-soft", "--ease-spring-sheet", "--dur-press", "--dur-hover", "--dur-ui", "--dur-panel-sm", "--dur-panel", "--dur-sheet", "--dur-exit", "--dur-cine"]) {
      expect(css, t).toContain(`${t}:`);
    }
  });
  it("keeps routine durations within the agreed bands", () => {
    const ms = (n: string) => Number(new RegExp(`${n}:\\s*(\\d+)ms`).exec(css)?.[1]);
    expect(ms("--dur-press")).toBeLessThanOrEqual(150);
    expect(ms("--dur-hover")).toBeLessThanOrEqual(150);
    expect(ms("--dur-ui")).toBeLessThanOrEqual(250);
    expect(ms("--dur-panel")).toBeLessThanOrEqual(350);
    expect(ms("--dur-exit")).toBeLessThanOrEqual(250);
  });
  it("has a reduced-motion block", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
});

describe("motion rules", () => {
  it("never animates `all`", () => {
    for (const { p, s } of sources) expect(strip(s), p).not.toMatch(/transition-all|transition:\s*all\b/);
  });
  it("never starts an element from scale(0)", () => {
    for (const { p, s } of sources) expect(strip(s), p).not.toMatch(/scale\(0\)|scale-0\b|scale-\[0\]/);
  });
  it("uses no ease-in / linear curves for UI (tokens only)", () => {
    for (const { p, s } of sources) {
      const t = strip(s);
      expect(t, p).not.toMatch(/(?<![-\w(])ease-in(?![-\w])|(?<![-\w(])ease-in-out(?![-\w])|(?<![-\w])ease-linear(?![-\w])/);
      // constant loops (spinner, shimmer) and scroll-linked animations legitimately use linear; transitions never do
      // (`visibility 0s linear` is an instant switch, not an eased movement)
      expect(t.replace(/visibility\s+0s\s+linear/g, ""), p).not.toMatch(/transition[^;{}]*\blinear\b(?!\()/);
    }
  });
  it("keeps blur to small values and off large surfaces", () => {
    const blurs = [...strip(css).matchAll(/blur\((\d+(?:\.\d+)?)px\)/g)].map((m) => Number(m[1]));
    // backdrop blurs on the header are allowed to be larger; animated blur stays small
    for (const b of blurs.filter((x) => x <= 4)) expect(b).toBeLessThanOrEqual(2);
  });
  it("names the grid-collapse utility .fold (Tailwind's `collapse` is visibility: collapse)", () => {
    expect(css).toMatch(/\.fold\b/);
    expect(css).not.toMatch(/^\s*\.collapse\b/m);
    expect(read("components/bag-line.tsx")).not.toMatch(/className="[^"]*\bcollapse\b/);
  });
  it("starts popovers from a visible scale, not zero", () => {
    // popovers and overlays only; badge glyphs (pop/tick) and the photo zoom (grows from the tap point) are different gestures
    const rules = [...strip(css).matchAll(/(\.(?:ov-pop|pop)\b[^{]*)\{([^}]*)\}/g)];
    expect(rules.length).toBeGreaterThan(0);
    for (const [, sel, body] of rules) for (const m of body.matchAll(/scale\((0?\.\d+)\)/g)) expect(Number(m[1]), sel + m[0]).toBeGreaterThanOrEqual(0.9);
  });
});

describe("overlay and indicator machinery", () => {
  it("overlays use the interruption-safe presence hook, not timers in components", () => {
    for (const f of ["components/nav.tsx", "components/search-overlay.tsx", "components/bag-drawer.tsx", "components/product-gallery.tsx"]) expect(read(f), f).toMatch(/usePresence/);
    const hook = read("lib/use-presence.ts");
    expect(hook).toMatch(/export function usePresence/);
    expect(hook).toMatch(/clearTimeout/);
  });
  it("overlays restore focus to their trigger", () => {
    for (const f of ["components/search-overlay.tsx", "components/bag-drawer.tsx", "components/product-gallery.tsx", "components/nav.tsx"]) expect(read(f), f).toMatch(/useReturnFocus/);
  });
  it("sliding indicators write straight to the DOM", () => {
    const s = read("components/ui/slider.tsx");
    expect(s).toMatch(/style\.transform/);
    expect(s).not.toMatch(/useState/);
  });
  it("read event geometry before queuing a state update (the updater may run after currentTarget is cleared)", () => {
    const nav = read("components/nav.tsx");
    expect(nav).not.toMatch(/setOrigin\(\(o\) => \(\{[^}]*originOf\(e\)/);
  });
});

describe("view transitions and hero", () => {
  it("shared photographs are cover-cropped during the morph, never stretched", () => {
    expect(css).toMatch(/::view-transition-old\(\.morph\), ::view-transition-new\(\.morph\) \{[^}]*object-fit:\s*cover/);
  });
  it("the old page leaves faster than the new one arrives (no ghosting)", () => {
    const out = Number(/::view-transition-old\(root\) \{ animation: fade-out (\d+)ms/.exec(css)?.[1]);
    const inn = Number(/::view-transition-new\(root\) \{ animation: fade-in (\d+)ms/.exec(css)?.[1]);
    expect(out).toBeLessThan(inn);
  });
  it("hero settle and veil are disabled for reduced motion and never gate the headline", () => {
    expect(css).toMatch(/\.hero-veil \{ display: none; \}/);
    expect(read("components/sections/index.tsx")).toMatch(/hero-veil[^>]*aria-hidden/);
  });
  it("magnetic pull is fine-pointer only and capped", () => {
    const m = read("components/ui/magnet.tsx");
    expect(m).toMatch(/hover: hover\) and \(pointer: fine/);
    expect(m).toMatch(/prefers-reduced-motion/);
    expect(m).toMatch(/Math\.min\(max/);
  });
  it("the bag sheet has a tap-to-dismiss handle and a drag-exempt close button", () => {
    const b = read("components/bag-drawer.tsx");
    expect(b).toMatch(/data-handle/);
    expect(b).toMatch(/data-nodrag/);
    expect(b).toMatch(/Dismiss bag/);
  });
});

describe("press feedback", () => {
  it("buttons scale to 0.97 on press", () => {
    expect(read("components/ui/button.ts")).toMatch(/active:scale-\[0\.97\]/);
    expect(css).toMatch(/\.press:active\s*\{\s*transform:\s*scale\(0\.97\)/);
  });
});

describe("honest ratings", () => {
  it("never hard-codes review stars outside genuine data", () => {
    const home = read("components/sections/index.tsx");
    expect(home).toMatch(/reviews/);
    // gold stars only appear inside components that receive review data
    for (const { p, s } of sources) if (/text-gold/.test(s) && /Star/.test(s)) expect(s, p).toMatch(/review|rating/i);
  });
});
