/**
 * Registry of every replaceable photograph / video on the storefront.
 * A slot with no asset renders an understated dark placeholder, so missing media never blocks a layout.
 * The founder dashboard builds its upload tiles from this list; sections in `config.home.sections`
 * reference slots by key.
 */
import type { MediaKind } from "./types";

export type MediaSlot = {
  key: string;
  label: string;
  kind: MediaKind;
  /** Recommended artwork — shown to the founder when uploading. */
  guidance: string;
};

export const MEDIA_SLOTS: MediaSlot[] = [
  {
    key: "home.hero",
    label: "Homepage hero",
    kind: "video",
    guidance:
      "Upload a 4K or 1080p master (16:9, 10–30s, loop-friendly, no audio needed). Add a separate portrait 9:16 cut for phones and a poster still (2400px wide). Set the focal point so the subject stays in frame. See docs/MEDIA.md for the ffmpeg recipe that produces the optimised renditions.",
  },
  { key: "home.feature.thobe", label: "Homepage feature — thobe", kind: "image", guidance: "Square or 4:5, 2000px wide. Falls back to the featured product's first photo." },
  { key: "home.collection.signature-shemaghs", label: "Collection tile — Shemaghs", kind: "image", guidance: "Square or 4:5, 1600px wide. Falls back to the first product photo." },
  { key: "home.collection.saudi-thobes", label: "Collection tile — Thobes", kind: "image", guidance: "Square or 4:5, 1600px wide." },
  { key: "home.collection.kufis", label: "Collection tile — Kufis", kind: "image", guidance: "Square or 4:5, 1600px wide." },
  { key: "home.collection.prayer-essentials", label: "Collection tile — Prayer essentials", kind: "image", guidance: "Square or 4:5, 1600px wide." },
  { key: "home.story", label: "Homepage story", kind: "image", guidance: "Landscape 3:2 or 16:9, 2400px wide. Lifestyle or craft photography." },
];

/** `config.<key>` rows the dashboard can edit (JSON). */
export const CONFIG_KEYS = ["home.sections", "announcement", "nav"] as const;
