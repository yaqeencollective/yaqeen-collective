/**
 * Commercial settings: the ONE place the free-delivery threshold and UK shipping price are read.
 * Source today: data/site.json -> shipping (placeholders until the owner confirms the shipping strategy).
 * Later: a Supabase `site_content` row `config.shipping`; only this module changes.
 * Copy in content.json / site.json uses {{freeThreshold}} and {{ukStandardPrice}}; never a literal amount.
 */
import site from "../../data/site.json";
import { gbp } from "./shipping";
import { internationalEnabled, type ShippingConfig } from "./shipping-config";

export type ShippingSettings = { freeThresholdGBP: number; ukStandardPriceGBP: number; deliveryDays?: { min: number; max: number } | null; international?: boolean };

/** The two figures the copy tokens and displays need, from the live shipping config (see lib/shipping-settings.ts). */
export const settingsOf = (c: ShippingConfig): ShippingSettings => ({ freeThresholdGBP: c.freeThresholdGBP, ukStandardPriceGBP: c.ukStandardPriceGBP, deliveryDays: c.deliveryDays, international: internationalEnabled(c) });

/** Build-time fallback only (data/site.json). Pages read the live config through getShippingConfig() instead. */
export function shippingSettings(): ShippingSettings {
  return { freeThresholdGBP: site.shipping.freeThresholdGBP, ukStandardPriceGBP: site.shipping.ukStandardPriceGBP };
}

const TOKENS: Record<string, (s: ShippingSettings) => string> = {
  freeThreshold: (s) => gbp(s.freeThresholdGBP),
  ukStandardPrice: (s) => gbp(s.ukStandardPriceGBP),
  // Delivery claims follow the dashboard's shipping settings: no estimate is published until the owner enters one, and we only say we
  // deliver abroad when international delivery is switched on with a price. An empty result removes the whole line (see resolveDeep).
  ukDeliveryLine: (s) => (s.deliveryDays ? `UK Standard: ${s.deliveryDays.min}\u2013${s.deliveryDays.max} business days.` : ""),
  internationalLine: (s) => (s.international ? "International delivery is available to the countries offered at checkout. The price is shown there." : "We currently deliver within the United Kingdom only."),
  deliveryAnswer: (s) => (s.deliveryDays ? `UK Standard delivery takes ${s.deliveryDays.min}\u2013${s.deliveryDays.max} business days after dispatch. You'll receive tracking once your order has been dispatched.` : "Delivery time depends on the carrier. You'll receive tracking once your order has been dispatched."),
  internationalAnswer: (s) => (s.international ? "Yes, to the countries offered at checkout. The delivery price is shown there." : "Not at the moment. We currently deliver within the United Kingdom only."),
  busyNote: (s) => (s.deliveryDays ? "Delivery times are estimates and may vary during busy periods such as Ramadan and Eid." : "Delivery may take longer during busy periods such as Ramadan and Eid."),
};

export function resolveTokens(text: string, s: ShippingSettings = shippingSettings()): string {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (TOKENS[k] ? TOKENS[k](s) : m));
}

/** Resolves tokens in every string of a JSON-like value (config, policies, FAQ). */
export function resolveDeep<T>(value: T, s: ShippingSettings = shippingSettings()): T {
  if (typeof value === "string") return resolveTokens(value, s) as T;
  if (Array.isArray(value)) {
    // A line that is only a token and resolves to nothing is dropped, so an unapproved claim never leaves an empty paragraph behind.
    return value.filter((v) => !(typeof v === "string" && /\{\{\w+\}\}/.test(v) && resolveTokens(v, s).trim() === "")).map((v) => resolveDeep(v, s)) as T;
  }
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveDeep(v, s)])) as T;
  return value;
}
