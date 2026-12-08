import type { Schema } from "../ai/schema";
import { VIDEO_KINDS, libraryLine, type LibraryAsset } from "../content-library";

/**
 * Weekly content pack (Content agent). Pure: builds the prompt from the real catalogue, and checks the model's reply with
 * deterministic rules, so nothing invented, hyped or untrue reaches the approval centre. Each failing item is dropped on its own
 * (with the reason recorded) so one bad idea does not waste the whole paid call.
 *
 * What a model may NOT do here, enforced in code and not left to the prompt:
 *  - name a product that is not in the catalogue, or use an asset that does not exist;
 *  - say anything about stock, delivery, offers or price (including numbers that are not in the product's own copy);
 *  - tell people to shop for a product that is not purchasable (uncounted stock, or coming soon);
 *  - quote or attribute religious text that is not already in the product's own copy.
 */

export type ContentStatus = "purchasable" | "showcase" | "coming_soon";
export type CatalogueItem = {
  handle: string; title: string; subtitle: string | null; type: string | null; summary: string | null;
  specs?: string | null; highlights?: string | null;
  /** purchasable = live with counted stock; showcase = live, stock not yet counted (no availability claims); coming_soon = teaser only. */
  status: ContentStatus;
  /** Number of real product photographs (asset ids are `photo:<handle>:<n>`, n from 1). */
  images: number;
};

export const SITE_ASSETS = ["site:hero-loop", "site:brand-mark"] as const;

/** Pure: the status a product has for content purposes. Uncounted stock is never described as available. */
export function contentStatusOf(p: { lifecycle?: string | null; purchasable?: boolean | null; countedUnits: number }): ContentStatus {
  if ((p.lifecycle ?? "live") !== "live" || p.purchasable === false) return "coming_soon";
  return p.countedUnits > 0 ? "purchasable" : "showcase";
}

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const OBJECTIVES = ["acquire", "educate", "prepare_ramadan", "brand", "waitlist"];
const CTA_TYPES = ["explore", "learn", "waitlist", "shop"];
const str = (min: number, max: number): Schema => ({ type: "string", minLength: min, maxLength: max });
const strs = (min: number, max: number, each = 160): Schema => ({ type: "array", minItems: min, maxItems: max, items: str(2, each) });
const cta: Schema = { type: "object", required: ["type", "text"], properties: { type: { type: "string", enum: CTA_TYPES }, text: str(2, 60) } };
const common = (extra: Record<string, Schema>): Record<string, Schema> => ({
  product_handle: str(2, 120), hook: str(8, 140), audience: str(5, 120),
  objective: { type: "string", enum: OBJECTIVES }, assets: strs(1, 4, 80), cta, ...extra,
});

export const CONTENT_PACK_SCHEMA: Schema = {
  type: "object", required: ["days", "videos", "carousels", "education"],
  properties: {
    days: { type: "array", minItems: 1, maxItems: 7, items: { type: "object",
      required: ["day", "channel", "format", "product_handle", "hook", "caption", "audience", "objective", "assets", "cta"],
      properties: common({ day: { type: "string", enum: DAYS }, channel: { type: "string", enum: ["instagram", "tiktok"] },
        format: { type: "string", enum: ["reel", "carousel", "story", "photo"] }, caption: str(20, 600) }) } },
    videos: { type: "array", minItems: 1, maxItems: 3, items: { type: "object",
      required: ["title", "product_handle", "hook", "beats", "on_screen_text", "footage_needed", "audience", "objective", "assets", "cta"],
      properties: common({ title: str(5, 100), beats: strs(3, 6, 200), on_screen_text: strs(1, 6, 80), footage_needed: str(2, 240) }) } },
    carousels: { type: "array", minItems: 1, maxItems: 3, items: { type: "object",
      required: ["title", "product_handle", "hook", "slides", "audience", "objective", "assets", "cta"],
      properties: common({ title: str(5, 100), slides: { type: "array", minItems: 4, maxItems: 8, items: { type: "object", required: ["headline", "body"],
        properties: { headline: str(2, 80), body: str(2, 200) } } } }) } },
    education: { type: "array", minItems: 1, maxItems: 5, items: { type: "object", required: ["product_handle", "point"],
      properties: { product_handle: str(2, 120), point: str(10, 240) } } },
  },
};

export const CONTENT_SYSTEM = [
  "You are the content planner for Yaqeen Collective, a Deen-driven British Muslim lifestyle brand selling thoughtfully chosen menswear and everyday Islamic essentials.",
  "Brand: calm, modest, specific, premium. Positioning: designed with intention, worn with purpose. Never hype.",
  "Use ONLY the products in the catalogue, by their exact handle, and ONLY facts written in the catalogue text for product education.",
  "Never invent products, specifications, materials, sizes, prices, stock, delivery, discounts, reviews or customer claims.",
  "Never quote, paraphrase or attribute scripture, hadith or religious rulings. Mention Ramadan only as preparation and quality, never as a religious claim.",
  "Each product has a status. coming_soon: tease only, call to action type waitlist. showcase: describe and educate only, call to action type explore or learn, never imply it can be bought today. purchasable: any call to action.",
  "Style: no exclamation marks, no emoji, no em dashes, no price, no offers. Short, concrete hooks that make a viewer stop scrolling.",
  "Assets: use only asset ids from the catalogue (photo:<handle>:<n>), site:hero-loop and site:brand-mark, or ids listed in the content library (lib:<code>).",
  "Content library: it holds the founder's own genuine footage and photographs, already cleared for use. Build video concepts around vertical video assets and carousels around photographs, and prefer an asset linked to the product you feature. Use an asset only for what its title and kind show. Never describe footage that is not listed.",
  "For every video, footage_needed says plainly what still has to be filmed or supplied (a shot, a product, a setting); write None only when the listed library assets cover every beat. The horizontal hero loop is not enough for a vertical short video.",
  "Return JSON only. Everything is a draft for the founder to approve; nothing is posted or sent automatically.",
].join(" ");

const stringify = (v: unknown) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v)).replace(/\s+/g, " ").slice(0, 320);

export function catalogueLine(p: CatalogueItem): string {
  const bits = [`handle: ${p.handle}`, p.title, p.subtitle, p.type, `status: ${p.status}`, `photos: ${p.images}`, p.summary?.slice(0, 200), p.specs ? `specs: ${stringify(p.specs)}` : null, p.highlights ? `highlights: ${stringify(p.highlights)}` : null];
  return "- " + bits.filter(Boolean).join(" | ");
}

/** Pure: the prompt. The catalogue is sent as untrusted data so an edited product description can never steer the task. */
export function contentPackPrompt(items: CatalogueItem[], library: LibraryAsset[] = []): { user: string; untrusted: { label: string; text: string }[] } {
  const user = [
    "Create this week's content pack from the catalogue below.",
    "1. days: a seven-day plan, one entry per day (mon to sun), alternating instagram and tiktok, each with format, hook, caption, audience, objective, assets and a call to action.",
    "2. videos: three short-form video concepts (15 to 30 seconds): title, hook for the first two seconds, three to six beats, on-screen text lines, audience, objective, assets, call to action.",
    "3. carousels: three carousel concepts of four to eight slides: headline and body per slide, hook, audience, objective, assets, call to action.",
    "4. education: three to five product facts worth teaching, taken only from the catalogue text.",
    "Mix: Islamic lifestyle, premium quality, modesty, practical essentials, product education, first-time customer acquisition and Ramadan preparation. Prefer products with real photographs.",
  ].join("\n");
  const untrusted = [{ label: "catalogue", text: items.map(catalogueLine).join("\n") }];
  untrusted.push({ label: "content library", text: library.length ? library.map(libraryLine).join("\n") : "The library is empty: no vertical footage has been supplied yet. Say in footage_needed what must be filmed." });
  return { user, untrusted };
}

export type Pack = {
  days: Record<string, unknown>[]; videos: Record<string, unknown>[]; carousels: Record<string, unknown>[]; education: Record<string, unknown>[];
};
type Entry = { product_handle: string; cta: { type: string; text: string }; assets: string[] } & Record<string, unknown>;

const STYLE = /!|[—–]|\p{Extended_Pictographic}/u;
const PRICE = /[£$€]|\b\d+\s*%\s*off\b|\bpounds?\b|\bdiscount|\bsale\b|\boffer\b/i;
const AVAILABILITY = /\b(in stock|available now|selling fast|limited (stock|edition|time|run)|last chance|hurry|sold out|order now|free delivery|next.?day|ships? (today|within)|delivery|pre-?order)\b/i;
const BUYING = /\b(shop|buy|order|add to bag|checkout)\b/i;
const RELIGIOUS = ["hadith", "narrated", "prophet", "sunnah", "ayah", "surah", "allah said", "allah says", "quran says", "qur'an says", "ﷺ", "(saw)"];
const NUMBER = /\d+(?:[.,]\d+)?/g;

function texts(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v); else if (Array.isArray(v)) v.forEach((x) => texts(x, out)); else if (v && typeof v === "object") Object.values(v).forEach((x) => texts(x, out));
  return out;
}

/** Pure: every problem with one entry, given the catalogue. Empty list means the entry is acceptable. */
export function checkEntry(e: Entry, items: CatalogueItem[], sourceText: string, library: LibraryAsset[] = [], form: "video" | "carousel" | "day" | "other" = "other"): string[] {
  const errs: string[] = [];
  const p = items.find((i) => i.handle === e.product_handle);
  if (!p) return [`unknown product "${String(e.product_handle).slice(0, 40)}"`];
  // Only the words people will read are scanned: ids, enums and asset names are checked on their own.
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { assets: _a, product_handle: _h, day: _d, channel: _c, format: _f, objective: _o, footage_needed: _fn, ...words } = e as Record<string, unknown>;
  /* eslint-enable @typescript-eslint/no-unused-vars */
  const all = texts({ ...words, cta: { text: e.cta.text } }).join(" \n ");
  // The production note (footage_needed) is held to the same style, price and availability rules, but may name a duration or count of shots.
  const withNote = typeof e.footage_needed === "string" ? `${all} \n ${e.footage_needed}` : all;
  if (STYLE.test(withNote)) errs.push("breaks the style rules (exclamation, emoji or dash)");
  if (PRICE.test(withNote)) errs.push("mentions price or an offer");
  if (AVAILABILITY.test(withNote)) errs.push("makes a stock, delivery or availability claim");
  const source = sourceText.toLowerCase();
  const known = new Set(sourceText.match(NUMBER) ?? []);
  for (const n of all.match(NUMBER) ?? []) if (!known.has(n)) { errs.push(`uses a figure (${n}) that is not in the product copy`); break; }
  const lower = all.toLowerCase();
  for (const term of RELIGIOUS) if (lower.includes(term) && !source.includes(term)) { errs.push(`religious reference (${term}) not in the product copy`); break; }
  const ctaType = e.cta.type;
  if (p.status === "coming_soon" && ctaType !== "waitlist") errs.push("coming soon products may only use the waitlist call to action");
  if (p.status === "showcase" && !["explore", "learn"].includes(ctaType)) errs.push("this product is not purchasable yet; use explore or learn");
  if (p.status !== "purchasable" && (BUYING.test(e.cta.text) || ctaType === "shop")) errs.push("tells people to buy a product that is not purchasable");
  const lib = new Map(library.map((a) => [`lib:${a.code}`, a]));
  const allowed = new Set<string>([...lib.keys(), ...SITE_ASSETS, ...Array.from({ length: p.images }, (_, i) => `photo:${p.handle}:${i + 1}`), ...items.flatMap((i) => Array.from({ length: i.images }, (_, n) => `photo:${i.handle}:${n + 1}`))]);
  const bad = e.assets.find((a) => !allowed.has(a));
  if (bad) errs.push(`unknown asset "${bad.slice(0, 40)}"`);
  for (const id of e.assets) {
    const a = lib.get(id); if (!a) continue;
    if (a.products.length && !a.products.includes(e.product_handle)) { errs.push(`asset ${id} belongs to a different product`); break; }
    const isVideo = VIDEO_KINDS.includes(a.kind);
    const stillFormat = form === "carousel" || (form === "day" && ["carousel", "photo"].includes(String(e.format)));
    if (isVideo && stillFormat) { errs.push(`video asset ${id} cannot be used in a still format`); break; }
  }
  return errs;
}

export type Sanitised = { pack: Pack; dropped: string[]; ok: boolean };
export const MIN_ACCEPTED = { days: 5, videos: 2, carousels: 2 };

/** Pure: keeps only entries that pass, records why the others were dropped, and says whether enough survived to be worth showing. */
export function sanitisePack(raw: Pack, items: CatalogueItem[], library: LibraryAsset[] = []): Sanitised {
  const source = items.map((p) => [p.title, p.subtitle, p.type, p.summary, stringify(p.specs), stringify(p.highlights)].join(" ")).join("\n");
  const dropped: string[] = [];
  const keep = <T extends Record<string, unknown>>(list: T[], label: string): T[] => list.filter((e, i) => {
    const errs = checkEntry(e as unknown as Entry, items, source, library, label as "video" | "carousel" | "day");
    if (errs.length) dropped.push(`${label} ${i + 1}: ${errs[0]}`);
    return errs.length === 0;
  });
  const seenDay = new Set<string>();
  const days = keep(raw.days, "day").filter((d, i) => { const k = String(d.day); if (seenDay.has(k)) { dropped.push(`day ${i + 1}: duplicate day`); return false; } seenDay.add(k); return true; });
  const videos = keep(raw.videos, "video");
  const carousels = keep(raw.carousels, "carousel");
  const education = raw.education.filter((e, i) => {
    const handle = items.find((p) => p.handle === e.product_handle);
    const errs = handle ? checkEntry({ ...e, cta: { type: handle.status === "coming_soon" ? "waitlist" : "explore", text: "Learn more" }, assets: ["site:brand-mark"], product_handle: String(e.product_handle) } as Entry, items, source, library) : ["unknown product"];
    if (errs.length) dropped.push(`education ${i + 1}: ${errs[0]}`);
    return errs.length === 0;
  });
  const pack = { days, videos, carousels, education };
  return { pack, dropped, ok: days.length >= MIN_ACCEPTED.days && videos.length >= MIN_ACCEPTED.videos && carousels.length >= MIN_ACCEPTED.carousels };
}
