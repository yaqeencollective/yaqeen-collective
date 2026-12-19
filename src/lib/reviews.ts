/**
 * Reviews are NEVER authored here. They come from a Judge.me export (scripts/import-judgeme.mjs → data/reviews.json
 * or the Supabase `reviews` table) and are shown verbatim with the reviewer's first name + initial only.
 */
export type Review = { id: string; name: string; rating: number; title?: string; body: string; date: string; product?: string; photos: string[]; verified: boolean };

/** Minimal RFC-4180 CSV parser (quoted fields, escaped quotes, newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const shortName = (full: string) => {
  const p = full.trim().split(/\s+/).filter(Boolean);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : p[0] ?? "Customer";
};

/** Judge.me export rows → publishable reviews. Drops spam/hidden/unpublished, 1–2★ are KEPT (no cherry-picking). */
export function reviewsFromJudgeMeCsv(csv: string): Review[] {
  const rows = parseCsv(csv);
  if (rows.length < 2) return [];
  const h = rows[0].map((x) => x.trim().toLowerCase());
  const idx = (n: string) => h.indexOf(n);
  const get = (r: string[], n: string) => (idx(n) >= 0 ? (r[idx(n)] ?? "").trim() : "");
  const out: Review[] = [];
  rows.slice(1).forEach((r, i) => {
    const body = get(r, "body");
    const rating = Number(get(r, "rating"));
    const curated = get(r, "curated").toLowerCase();
    if (!body || !(rating >= 1 && rating <= 5)) return;
    if (["spam", "hidden", "not-yet", "rejected"].includes(curated)) return;
    const photos = get(r, "picture_urls").split(/[,\s]+/).filter((u) => /^https:\/\//.test(u));
    out.push({ id: `jm-${i}`, name: shortName(get(r, "reviewer_name")), rating, title: get(r, "title") || undefined, body, date: get(r, "review_date").slice(0, 10), product: get(r, "product_handle") || undefined, photos, verified: true });
  });
  return out;
}

export function summarise(reviews: Review[], fallback: { average: number; count: number }) {
  return reviews.length ? { average: Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 100) / 100, count: reviews.length, fromData: true as const } : { ...fallback, fromData: false as const };
}

/** Reviews written about one product (matched on the Judge.me product handle), newest first. */
export const forProduct = (reviews: Review[], handle: string) =>
  reviews.filter((r) => r.product === handle).sort((a, b) => b.date.localeCompare(a.date));
