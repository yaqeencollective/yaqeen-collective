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
  // Winter collection and gifting (photography brief: docs/PHOTOGRAPHY_BRIEF.md). Empty slots render nothing or quiet negative space.
  { key: "winter.hero", label: "Winter collection: hero", kind: "image", guidance: "Collection hero, landscape 16:9, 2400px wide, with a 4:5 mobile crop. Mark as concept preview until it is a photograph of confirmed stock." },
  { key: "winter.studio", label: "Winter collection: product studio", kind: "image", guidance: "Clean studio photograph of the djellaba on a neutral ground, 4:5, 2000px wide." },
  { key: "winter.editorial", label: "Winter collection: editorial lifestyle", kind: "image", guidance: "Lifestyle photograph, worn, outdoors or in a quiet interior. Landscape 3:2, 2400px wide." },
  { key: "winter.detail", label: "Winter collection: material detail", kind: "image", guidance: "Close-up of fabric, stitching or hood. Square, 1600px wide." },
  { key: "gifts.hero", label: "Gifting: hero", kind: "image", guidance: "Gift box hero, landscape 16:9, 2400px wide, with a 4:5 mobile crop." },
  { key: "gifts.box", label: "Gifting: the gift box", kind: "image", guidance: "The box open and closed, 4:5, 2000px wide. Photograph a real sample once packaging is chosen." },
  { key: "gifts.editorial", label: "Gifting: editorial lifestyle", kind: "image", guidance: "The gift being given or opened. Landscape 3:2, 2400px wide." },
  { key: "gifts.detail", label: "Gifting: detail", kind: "image", guidance: "Close-up of packaging, tissue, a handwritten message card. Square, 1600px wide." },
  { key: "home.story", label: "Homepage story", kind: "image", guidance: "Landscape 3:2 or 16:9, 2400px wide. Lifestyle or craft photography." },
];

/** `config.<key>` rows the dashboard can edit (JSON). */
export const CONFIG_KEYS = ["home.sections", "announcement", "nav"] as const;
