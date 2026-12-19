/**
 * Proposes which products a review text mentions. Suggestions only: nothing is linked until the founder approves, and a mention never
 * proves what the reviewer bought. Deterministic keyword matching on real product titles, aliases and handles; no model call, no cost.
 */
export type ProductRef = { handle: string; title: string };
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Words too generic to identify one product on their own. */
const GENERIC = new Set(["edition", "collection", "the", "white", "black", "grey", "gray", "thobe", "shemagh", "kufi", "prayer", "mat", "saudi", "premium", "quran", "banded", "heavyweight"]);

export function suggestProducts(text: string, products: ProductRef[]): { handle: string; matchedOn: string }[] {
  const t = ` ${norm(text)} `;
  const out: { handle: string; matchedOn: string }[] = [];
  for (const p of products) {
    const candidates = new Set<string>([norm(p.title), norm(p.handle.replace(/-/g, " "))]);
    // distinctive name words such as "mukallah" or "rawdah": identify a design even if the reviewer drops "Edition"
    for (const w of norm(p.title).split(" ")) if (w.length >= 5 && !GENERIC.has(w)) candidates.add(w);
    const hit = [...candidates].filter((c) => c.length >= 4).find((c) => t.includes(` ${c} `));
    if (hit) out.push({ handle: p.handle, matchedOn: hit });
  }
  return out;
}
