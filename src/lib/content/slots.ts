/**
 * Registry of every replaceable photograph / video on the storefront.
 * Each slot renders a branded placeholder until a URL is supplied
 * (data/content.json locally, the `site_content` table in Supabase).
 * The founder dashboard builds its upload tiles from this list.
 */
export type MediaKind = "image" | "video";

export type MediaSlot = {
  key: string;
  label: string;
  kind: MediaKind;
  /** Recommended artwork shape — shown to the founder when uploading. */
  guidance: string;
};

export const MEDIA_SLOTS: MediaSlot[] = [
  { key: "home.hero.video", label: "Homepage hero video", kind: "video", guidance: "16:9 landscape (also crops well to 9:16), 10–20s loop, MP4 H.264, under 12 MB, no audio." },
  { key: "home.hero.poster", label: "Homepage hero poster", kind: "image", guidance: "Still frame shown while the video loads. 2400×1350 JPG." },
  { key: "home.spotlight.image", label: "Homepage spotlight", kind: "image", guidance: "Hero product on a dark background, 4:5, 2000px wide. Falls back to the product's first photo." },
  { key: "home.collection.signature-shemaghs", label: "Shemaghs tile", kind: "image", guidance: "Portrait 4:5, 1600px wide. Falls back to the collection's first product photo." },
  { key: "home.collection.saudi-thobes", label: "Thobes tile", kind: "image", guidance: "Portrait 4:5, 1600px wide." },
  { key: "home.collection.kufis", label: "Kufis tile", kind: "image", guidance: "Square 1:1, 1200px wide." },
  { key: "home.collection.prayer-essentials", label: "Prayer essentials tile", kind: "image", guidance: "Square 1:1, 1200px wide." },
  { key: "home.story.image", label: "Brand story image", kind: "image", guidance: "Portrait 4:5, 1600px wide. Lifestyle or craft photography." },
];

export const TEXT_KEYS = [
  "home.hero.kicker",
  "home.hero.heading",
  "home.hero.sub",
  "home.statement",
  "home.story.kicker",
  "home.story.heading",
  "home.cta.heading",
] as const;
export type TextKey = (typeof TEXT_KEYS)[number];
