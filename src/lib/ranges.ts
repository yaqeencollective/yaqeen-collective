/**
 * The four Yaqeen ranges (brand architecture). Names and purposes are the owner's wording.
 * Existing collection URLs (/collections/signature-shemaghs, saudi-thobes, kufis, prayer-essentials) are unchanged: ranges are an
 * additional layer above them, so no link, redirect or search ranking is lost.
 */
export type RangeDef = { handle: string; title: string; purpose: string; types: string[]; href: string };

export const RANGES: RangeDef[] = [
  { handle: "yaqeen-clothing", title: "Yaqeen Clothing", purpose: "Thobes, winter djellabas and eventually abayas", types: ["Thobe", "Djellaba", "Abaya"], href: "/collections/yaqeen-clothing" },
  { handle: "yaqeen-essentials", title: "Yaqeen Essentials", purpose: "Qurans, prayer mats and practical accessories", types: ["Quran", "Prayer Mat"], href: "/collections/yaqeen-essentials" },
  { handle: "yaqeen-heritage", title: "Yaqeen Heritage", purpose: "Premium shemaghs and kufis", types: ["Shemagh", "Kufi"], href: "/collections/yaqeen-heritage" },
  { handle: "yaqeen-gifting", title: "Yaqeen Gifting", purpose: "Personalised and curated luxury gift boxes", types: [], href: "/gifts" },
];

export const rangeOfType = (type: string): RangeDef | undefined => RANGES.find((r) => r.types.includes(type));
