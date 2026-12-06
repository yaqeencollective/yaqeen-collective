/** Lightweight, dependency-free product search shared by the overlay (client) and /search (server). */

export type SearchEntry = {
  handle: string;
  title: string;
  subtitle?: string;
  type: string;
  tags: string[];
  summary?: string;
  image?: string;
  price: string;
  available: boolean;
  /** Why it cannot be bought today ("Coming soon", "Sold out"); absent when it can. */
  label?: string;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/['’]/g, "");

const stem = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
const tokens = (s: string) => norm(s).split(/[\s-]+/).filter(Boolean).map(stem);

/** Every query word must match somewhere; title matches outrank type/tag, which outrank summary. */
export function searchProducts(entries: SearchEntry[], query: string, limit = 24): SearchEntry[] {
  const q = tokens(query);
  if (!q.length) return [];
  const scored: { e: SearchEntry; score: number; i: number }[] = [];
  entries.forEach((e, i) => {
    const title = tokens(e.title);
    const sub = tokens(e.subtitle ?? "");
    const meta = tokens(`${e.type} ${e.tags.join(" ")}`);
    const body = tokens(e.summary ?? "");
    let score = 0;
    for (const t of q) {
      let s = 0;
      if (title.some((w) => w === t)) s = 12;
      else if (title.some((w) => w.startsWith(t))) s = 9;
      else if (title.some((w) => w.includes(t))) s = 5;
      else if (meta.some((w) => w === t || w.startsWith(t))) s = 6;
      else if (sub.some((w) => w.startsWith(t) || w.includes(t))) s = 4;
      else if (body.some((w) => w.startsWith(t))) s = 1;
      if (!s) return; // a word that matches nothing excludes the product
      score += s;
    }
    scored.push({ e, score: score + (e.available ? 0.5 : 0), i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map((s) => s.e);
}
