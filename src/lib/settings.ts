/**
 * Commercial settings: the ONE place the free-delivery threshold and UK shipping price are read.
 * Source today: data/site.json -> shipping (placeholders until the owner confirms the shipping strategy).
 * Later: a Supabase `site_content` row `config.shipping`; only this module changes.
 * Copy in content.json / site.json uses {{freeThreshold}} and {{ukStandardPrice}}; never a literal amount.
 */
import site from "../../data/site.json";
import { gbp } from "./shipping";

export type ShippingSettings = { freeThresholdGBP: number; ukStandardPriceGBP: number };

export function shippingSettings(): ShippingSettings {
  return { freeThresholdGBP: site.shipping.freeThresholdGBP, ukStandardPriceGBP: site.shipping.ukStandardPriceGBP };
}

const TOKENS: Record<string, (s: ShippingSettings) => string> = {
  freeThreshold: (s) => gbp(s.freeThresholdGBP),
  ukStandardPrice: (s) => gbp(s.ukStandardPriceGBP),
};

export function resolveTokens(text: string, s: ShippingSettings = shippingSettings()): string {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (TOKENS[k] ? TOKENS[k](s) : m));
}

/** Resolves tokens in every string of a JSON-like value (config, policies, FAQ). */
export function resolveDeep<T>(value: T, s: ShippingSettings = shippingSettings()): T {
  if (typeof value === "string") return resolveTokens(value, s) as T;
  if (Array.isArray(value)) return value.map((v) => resolveDeep(v, s)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveDeep(v, s)])) as T;
  return value;
}
