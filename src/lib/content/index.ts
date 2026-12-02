import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import local from "../../../data/content.json";
import { type MediaKind, type TextKey } from "./slots";

export type MediaAsset = { url: string; kind: MediaKind; alt?: string };
export type SiteContent = {
  text: Record<string, string>;
  media: Record<string, MediaAsset>;
};

const defaults: SiteContent = {
  text: local.text as Record<string, string>,
  media: local.media as Record<string, MediaAsset>,
};

/** Pure merge of Supabase `site_content` rows over the local defaults (unit-tested). */
export function mergeContentRows(
  rows: { key: string; value: unknown }[],
  base: SiteContent = defaults,
): SiteContent {
  const out: SiteContent = { text: { ...base.text }, media: { ...base.media } };
  for (const { key, value } of rows) {
    if (key.startsWith("text.") && typeof value === "string" && value.trim()) {
      out.text[key.slice(5)] = value;
    } else if (key.startsWith("media.")) {
      const slot = key.slice(6);
      if (value === null) {
        delete out.media[slot];
      } else if (value && typeof value === "object" && typeof (value as MediaAsset).url === "string") {
        out.media[slot] = value as MediaAsset;
      }
    } else if (key === "hero_heading" && typeof value === "string") {
      out.text["home.hero.heading"] = value; // legacy keys from migration 001
    } else if (key === "hero_subheading" && typeof value === "string") {
      out.text["home.hero.sub"] = value;
    }
  }
  return out;
}

export async function getContent(): Promise<SiteContent> {
  "use cache";
  cacheLife("minutes");
  cacheTag("content");
  if (process.env.COMMERCE_PROVIDER === "supabase") {
    try {
      const { createServerClient } = await import("../supabase/server");
      const { data, error } = await createServerClient().from("site_content").select("key,value");
      if (!error && data) return mergeContentRows(data);
    } catch {
      /* fall through to local defaults */
    }
  }
  return defaults;
}

export async function getText(key: TextKey): Promise<string> {
  return (await getContent()).text[key] ?? "";
}
export async function getMedia(key: string): Promise<MediaAsset | null> {
  return (await getContent()).media[key] ?? null;
}
