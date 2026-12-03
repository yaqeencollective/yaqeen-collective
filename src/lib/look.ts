import type { CardProduct } from "./card";

/**
 * Simple, explainable pairing rules (no AI, no cost): what completes an outfit, by product type.
 * Only in-stock products are ever suggested, one per complementary type, and nothing already owned.
 */
export const COMPLEMENTS: Record<string, string[]> = {
  Thobe: ["Shemagh", "Kufi"],
  Kufi: ["Thobe", "Shemagh"],
  Shemagh: ["Thobe", "Kufi"],
};

const COLOURS = ["white", "black", "grey", "gray", "navy", "emerald", "cream"];
export const colourOf = (c: Pick<CardProduct, "title" | "subtitle">): string | null => {
  const s = `${c.title} ${c.subtitle ?? ""}`.toLowerCase();
  const hit = COLOURS.find((w) => new RegExp(`\\b${w}\\b`).test(s));
  return hit === "gray" ? "grey" : hit ?? null;
};

/** Colours that read as a deliberate pairing (neutral thobe/kufi with a dark or white shemagh). */
const HARMONY: Record<string, string[]> = {
  white: ["white", "black", "cream", "navy"],
  black: ["black", "white", "grey", "cream"],
  grey: ["black", "white", "grey"],
};

function score(base: CardProduct, c: CardProduct, bestsellers: Set<string>): number {
  let s = 0;
  const bc = colourOf(base), cc = colourOf(c);
  if (bc && cc) s += bc === cc ? 3 : HARMONY[bc]?.includes(cc) ? 2 : 0;
  if (bestsellers.has(c.handle)) s += 1;
  if (c.quick) s += 0.5; // one-tap add keeps the journey frictionless
  return s;
}

/** "Complete the look" for a product page: up to `max` pieces, one per complementary type, best-scored first. */
export function completeTheLook(base: CardProduct, all: CardProduct[], opts: { max?: number; bestsellers?: string[] } = {}): CardProduct[] {
  const types = COMPLEMENTS[base.type];
  if (!types) return [];
  const best = new Set(opts.bestsellers ?? []);
  const out: CardProduct[] = [];
  for (const t of types) {
    const pool = all.filter((c) => c.type === t && c.available && c.handle !== base.handle);
    // stable: higher score first, otherwise catalogue order
    const pick = pool.map((c, i) => ({ c, i, s: score(base, c, best) })).sort((a, b) => b.s - a.s || a.i - b.i)[0];
    if (pick) out.push(pick.c);
  }
  return out.slice(0, opts.max ?? 2);
}

/** Smart bag: ONE genuinely relevant piece for what's already in the bag (a missing complementary type). */
export function suggestForBag(bagHandles: string[], all: CardProduct[], bestsellers: string[] = []): CardProduct | null {
  const inBag = bagHandles.map((h) => all.find((c) => c.handle === h)).filter((c): c is CardProduct => Boolean(c));
  if (!inBag.length) return null;
  const owned = new Set(inBag.map((c) => c.type));
  const owner = inBag[inBag.length - 1]; // most recently added drives the suggestion
  const best = new Set(bestsellers);
  for (const t of COMPLEMENTS[owner.type] ?? []) {
    if (owned.has(t)) continue;
    const pick = all
      .filter((c) => c.type === t && c.available && c.quick && !bagHandles.includes(c.handle)) // one-tap only
      .map((c, i) => ({ c, i, s: score(owner, c, best) }))
      .sort((a, b) => b.s - a.s || a.i - b.i)[0];
    if (pick) return pick.c;
  }
  return null;
}
