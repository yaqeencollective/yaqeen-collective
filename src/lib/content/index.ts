import { resolveDeep, settingsOf } from "../settings";
import { getShippingConfig } from "../shipping-settings";
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import local from "../../../data/content.json";
import { normalizeSections } from "./sections";
import type { Announcement, MediaAsset, NavConfig, NewsletterConfig, SiteConfig, SiteContent } from "./types";

export type * from "./types";

const defaults: SiteContent = {
  media: local.media as unknown as Record<string, MediaAsset>,
  config: {
    sections: normalizeSections(local.config.sections),
    announcement: local.config.announcement as Announcement,
    nav: local.config.nav as NavConfig,
    newsletter: local.config.newsletter as NewsletterConfig,
  },
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Pure merge of Supabase `site_content` rows over the local defaults (unit-tested). */
export function mergeContentRows(rows: { key: string; value: unknown }[], base: SiteContent = defaults): SiteContent {
  const config: SiteConfig = { ...base.config };
  const out: SiteContent = { media: { ...base.media }, config };
  for (const { key, value } of rows) {
    if (key.startsWith("media.")) {
      const slot = key.slice(6);
      if (value === null) delete out.media[slot];
      else if (isObj(value) && typeof value.url === "string" && value.url) out.media[slot] = value as unknown as MediaAsset;
    } else if (key === "config.home.sections") {
      const s = normalizeSections(value);
      if (s.length) config.sections = s;
    } else if (key === "config.announcement" && isObj(value) && typeof value.text === "string") {
      config.announcement = { enabled: value.enabled !== false, text: value.text, href: typeof value.href === "string" ? value.href : undefined };
    } else if (key === "config.newsletter" && isObj(value)) {
      const v = value as Partial<NewsletterConfig>;
      const b = config.newsletter;
      config.newsletter = {
        ...b,
        ...(typeof v.enabled === "boolean" && { enabled: v.enabled }),
        ...(typeof v.headline === "string" && v.headline && { headline: v.headline }),
        ...(typeof v.body === "string" && v.body && { body: v.body }),
        ...(typeof v.cta === "string" && v.cta && { cta: v.cta }),
        ...(typeof v.incentiveBody === "string" && v.incentiveBody && { incentiveBody: v.incentiveBody }),
        ...(typeof v.consentText === "string" && v.consentText && { consentText: v.consentText }),
        incentive: { ...b.incentive, ...(isObj(v.incentive) ? v.incentive : {}) },
        prompt: { ...b.prompt, ...(isObj(v.prompt) ? v.prompt : {}) },
      };
    } else if (key === "config.nav" && isObj(value) && Array.isArray(value.links)) {
      const links = value.links.filter((l): l is { label: string; href: string } => isObj(l) && typeof l.label === "string" && typeof l.href === "string");
      if (links.length) config.nav = { links };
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

export async function getMedia(key: string): Promise<MediaAsset | null> {
  return (await getContent()).media[key] ?? null;
}
export async function getConfig(): Promise<SiteConfig> {
  const [content, ship] = await Promise.all([getContent(), getShippingConfig()]);
  return resolveDeep(content.config, settingsOf(ship));
}
