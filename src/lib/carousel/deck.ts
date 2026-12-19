import type { Deck, Slide } from "./spec";

/** Slides are stored on the calendar item as "headline | body" lines. Opening slide is a cover, the last one the call to action. */
export function deckFromItem(item: { shot_list?: string[] | null; hook?: string | null; cta?: string | null; product_handles?: string[] | null; platform?: string }): Deck {
  const lines = (item.shot_list ?? []).map((l) => { const [h, ...b] = l.split("|"); return { headline: (h ?? "").trim().slice(0, 110), body: b.join("|").trim().slice(0, 260) }; }).filter((l) => l.headline);
  const slides: Slide[] = lines.map((l, i) => ({ template: i === 0 ? "cover" : "statement", headline: l.headline, ...(l.body ? { body: l.body } : {}) }));
  if (!slides.length && item.hook) slides.push({ template: "cover", headline: item.hook.slice(0, 90) });
  if (slides.length && item.cta && slides.length < 10) slides.push({ template: "cta", headline: "Take a closer look", cta: item.cta.slice(0, 40) });
  return { size: item.platform === "tiktok" ? "tiktok_photo" : "instagram_portrait", slides, showBrand: true, showCounter: true };
}

/** The reverse: the lines stored on the calendar item. */
export const itemLinesFromDeck = (d: Deck): string[] => d.slides.filter((s) => s.template !== "cta").map((s) => `${s.headline.slice(0, 80)} | ${(s.body ?? "").slice(0, 150)}`.trim());
