/**
 * Audience segments for the single customer database (customers, subscribers, waitlist_entries, orders, wholesale_enquiries).
 * Pure. A person is in a segment because of something they actually did (a registration, a purchase, an enquiry); "marketable" counts only
 * people with a recorded marketing permission that has not been withdrawn. Sending to any segment remains a separate, founder-approved step
 * and automatic sending stays off.
 */
export const SEGMENTS = [
  ["djellaba", "Moroccan winter djellabas"], ["shemagh_premium", "Premium shemaghs"], ["shemagh_lightweight", "Lightweight shemaghs"], ["kufi", "Masri kufis"],
  ["thobe", "Saudi thobes"], ["prayer_mat", "Prayer mats"], ["ramadan_gifting", "Ramadan gifting"], ["eid_gifting", "Eid gifting"], ["gift_box", "Gift boxes"],
  ["travel", "Travel essentials"], ["kit", "Yaqeen On-the-Go Kit"], ["previous", "Previous customers"], ["repeat", "Repeat customers"], ["wholesale", "Wholesale customers"], ["giveaway", "Giveaway participants (marketing consent)"],
] as const;
export type SegmentKey = (typeof SEGMENTS)[number][0];
export type ProductFacts = { handle: string; type?: string | null; tags?: string[] | null; gift_category?: string | null };

/** Product-based segments from catalogue facts. Shemagh weight classes come from founder tags ("premium", "lightweight"); untagged shemaghs are not guessed. */
export function productSegments(p: ProductFacts): SegmentKey[] {
  const t = `${p.type ?? ""} ${p.gift_category ?? ""} ${(p.tags ?? []).join(" ")} ${p.handle}`.toLowerCase();
  const out: SegmentKey[] = [];
  if (/djellaba/.test(t)) out.push("djellaba");
  if (/shemagh|keffiyeh|ghutra/.test(t) || p.gift_category === "shemagh") { if (/lightweight|light-weight/.test(t)) out.push("shemagh_lightweight"); if (/premium/.test(t)) out.push("shemagh_premium"); }
  if (/kufi|taqiyah/.test(t) || p.gift_category === "kufi") out.push("kufi");
  if (/thobe|thawb/.test(t) || p.gift_category === "thobe") out.push("thobe");
  if (/prayer[- ]?mat|sejadah|\bmat\b/.test(t) || p.gift_category === "prayer_mat") out.push("prayer_mat");
  if (/travel|pocket|portable|wudu|istinja/.test(t)) out.push("travel");
  if (/on-the-go|on the go|kit/.test(t)) out.push("kit");
  if (/gift[- ]?box/.test(t)) out.push("gift_box");
  if (/\bramadan\b/.test(t)) out.push("ramadan_gifting");
  if (/\beid\b/.test(t)) out.push("eid_gifting");
  return [...new Set(out)];
}
export type Person = { email: string; segments: Set<SegmentKey>; marketing: boolean };
/** Tally people per segment; `marketable` is people with permission to receive marketing. */
export function tally(people: Person[]) {
  const out = Object.fromEntries(SEGMENTS.map(([k]) => [k, { people: 0, marketable: 0 }])) as Record<SegmentKey, { people: number; marketable: number }>;
  for (const p of people) for (const s of p.segments) { out[s].people++; if (p.marketing) out[s].marketable++; }
  return out;
}
/** Combines the sources into one person per email. Never merges across differently-cased emails twice. */
export function addPerson(map: Map<string, Person>, email: string, segs: SegmentKey[], marketing: boolean) {
  const e = email.trim().toLowerCase(); if (!e) return;
  const p = map.get(e) ?? { email: e, segments: new Set<SegmentKey>(), marketing: false };
  for (const s of segs) p.segments.add(s);
  if (marketing) p.marketing = true;
  map.set(e, p);
}
