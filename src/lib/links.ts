/**
 * Yaqeen's link-in-bio (pure, unit-tested). The founder edits this list in the Founder app; /links renders it and every tap goes through /go/l/<id>,
 * which counts it by destination and traffic source and then redirects. Destinations are this site's own paths or https links only.
 */
export type LinkItem = { id: string; label: string; sub: string; href: string; featured: boolean; hidden: boolean };
export type LinksConfig = { links: LinkItem[] };
export const DEFAULT_LINKS: LinksConfig = {
  links: [
    { id: "giveaway", label: "WhatsApp & Giveaway", sub: "100 followers. Two winners.", href: "/giveaway/community-draw-1", featured: true, hidden: false },
    { id: "community", label: "Join the Community", sub: "Exclusive offers, reminders and early access.", href: "/community", featured: false, hidden: false },
    { id: "winter", label: "The Winter Collection", sub: "Moroccan hooded djellabas.", href: "/winter-drop", featured: false, hidden: false },
  ],
};
const MAX_LINKS = 12;
const slug = (v: unknown) => (typeof v === "string" && /^[a-z0-9][a-z0-9-]{1,29}$/.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : null);
/** A destination must be a path on this site or an https link. Anything else (javascript:, data:, protocol-relative, http) is refused. */
export function safeHref(v: unknown): string | null {
  if (typeof v !== "string") return null; const t = v.trim(); if (t.length > 300) return null;
  if (/^\/(?!\/)[A-Za-z0-9/_\-.~%?=&#:+@,]*$/.test(t)) return t;
  try { const u = new URL(t); return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password ? u.toString() : null; } catch { return null; }
}
/** Accepts anything, returns a safe list: invalid rows dropped, text limited, ids unique, at most one featured link (the first marked), order kept. Empty input gives the defaults. */
export function parseLinks(raw: unknown): LinksConfig {
  const arr = (raw && typeof raw === "object" && Array.isArray((raw as { links?: unknown }).links) ? (raw as { links: unknown[] }).links : null);
  if (!arr) return DEFAULT_LINKS;
  const seen = new Set<string>(); const out: LinkItem[] = [];
  for (const r of arr.slice(0, MAX_LINKS)) {
    const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>; const id = slug(o.id), href = safeHref(o.href); const label = typeof o.label === "string" ? o.label.trim().slice(0, 40) : "";
    if (!id || !href || !label || seen.has(id)) continue; seen.add(id);
    out.push({ id, label, sub: typeof o.sub === "string" ? o.sub.trim().slice(0, 70) : "", href, featured: o.featured === true, hidden: o.hidden === true });
  }
  let f = false; for (const l of out) { if (l.featured && !f) f = true; else l.featured = false; }
  return { links: out };
}
/** Traffic source for a visit: utm_source, source or ref, lower-cased and cleaned; otherwise "direct". */
export function trafficSource(q: Record<string, string | string[] | undefined>): string {
  for (const k of ["utm_source", "source", "ref"]) { const v = q[k]; const s = (Array.isArray(v) ? v[0] : v) ?? ""; const c = s.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30); if (c) return c; }
  return "direct";
}
/** Where a tap goes: the destination with the traffic source added to this site's own paths so downstream pages keep attribution. */
export function destination(href: string, source: string): string {
  if (!href.startsWith("/")) return href; const [path, hash] = href.split("#"); const u = new URL(path, "https://x.test"); if (!u.searchParams.has("source")) u.searchParams.set("source", source);
  return `${u.pathname}${u.search}${hash ? `#${hash}` : ""}`;
}
export const linkOut = (id: string, source: string) => `/go/l/${id}?source=${encodeURIComponent(source)}`;
export type LinkStat = { clicks: number; last7: number; last30: number; bySource: Record<string, number> };
