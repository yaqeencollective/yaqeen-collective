/**
 * Shipping: ONE configuration read by the bag, product page, footer, policy copy AND Stripe Checkout, so what is advertised is what is charged.
 * Defaults come from data/site.json (provisional). The dashboard stores an override in `site_content` key `config.shipping`.
 * Pure (unit-tested). Rules the owner asked for:
 *  - nothing is "approved" until the owner says so (`approved`), and the dashboard shows the figures as provisional until then;
 *  - international delivery is OFF unless countries beyond the UK are listed AND an international price is set;
 *  - no delivery-time estimate is shown anywhere (site or Stripe) unless one has been entered.
 */
import site from "../../data/site.json";
import { ukShippingRate } from "./shipping";

export type ShippingConfig = {
  freeThresholdGBP: number;
  ukStandardPriceGBP: number;
  /** ISO 3166-1 alpha-2 codes Stripe may deliver to. Default: United Kingdom only. */
  countries: string[];
  /** Flat price for every non-UK country; null while international delivery is not approved. */
  internationalPriceGBP: number | null;
  /** Business days shown in Stripe and on the site; null = no estimate is published. */
  deliveryDays: { min: number; max: number } | null;
  /** The owner has confirmed these numbers. False = provisional (shown as such in the dashboard). */
  approved: boolean;
};

export const DEFAULT_SHIPPING: ShippingConfig = {
  freeThresholdGBP: site.shipping.freeThresholdGBP,
  ukStandardPriceGBP: site.shipping.ukStandardPriceGBP,
  countries: ["GB"],
  internationalPriceGBP: null,
  deliveryDays: null,
  approved: false,
};

/** Countries Stripe Checkout supports for shipping that this shop may ever enable (kept short and deliberate). */
export const SHIPPABLE_COUNTRIES = ["GB", "IE", "US", "CA", "AU", "DE", "FR", "NL", "BE", "ES", "IT", "SE", "AE", "SA", "MY", "SG"] as const;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const money = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max && Math.round(n * 100) === n * 100 ? n : null; };

export function parseShippingConfig(raw: unknown): { ok: true; value: ShippingConfig } | { ok: false; error: string } {
  if (!isObj(raw)) return { ok: false, error: "Invalid shipping settings." };
  const threshold = money(raw.freeThresholdGBP, 1000);
  if (threshold === null) return { ok: false, error: "Free-delivery threshold must be £0 to £1,000, in whole pence." };
  const uk = money(raw.ukStandardPriceGBP, 100);
  if (uk === null) return { ok: false, error: "UK delivery price must be £0 to £100, in whole pence." };
  const countries = Array.isArray(raw.countries) ? [...new Set(raw.countries.map((c) => String(c).toUpperCase()))] : ["GB"];
  if (!countries.length || countries.length > 20 || countries.some((c) => !(SHIPPABLE_COUNTRIES as readonly string[]).includes(c))) return { ok: false, error: "Choose delivery countries from the list." };
  const abroad = countries.some((c) => c !== "GB");
  const intl = raw.internationalPriceGBP === null || raw.internationalPriceGBP === undefined || raw.internationalPriceGBP === "" ? null : money(raw.internationalPriceGBP, 200);
  if (abroad && (intl === null || intl <= 0)) return { ok: false, error: "Set an international delivery price before enabling countries outside the UK." };
  if (!abroad && raw.internationalPriceGBP !== null && raw.internationalPriceGBP !== undefined && raw.internationalPriceGBP !== "" && intl === null) return { ok: false, error: "International price must be £0 to £200." };
  let deliveryDays: ShippingConfig["deliveryDays"] = null;
  if (isObj(raw.deliveryDays)) {
    const min = Number(raw.deliveryDays.min), max = Number(raw.deliveryDays.max);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min || max > 60) return { ok: false, error: "Delivery estimate must be whole business days, minimum no more than maximum." };
    deliveryDays = { min, max };
  }
  return { ok: true, value: { freeThresholdGBP: threshold, ukStandardPriceGBP: uk, countries: countries.includes("GB") ? ["GB", ...countries.filter((c) => c !== "GB")] : countries, internationalPriceGBP: abroad ? intl : null, deliveryDays, approved: raw.approved === true } };
}

/** The stored override over the defaults. A malformed stored value is ignored (defaults win) rather than breaking checkout. */
export function mergeShipping(stored: unknown, base: ShippingConfig = DEFAULT_SHIPPING): ShippingConfig {
  if (!isObj(stored)) return base;
  const r = parseShippingConfig({ ...base, ...stored });
  return r.ok ? r.value : base;
}

export const internationalEnabled = (c: ShippingConfig) => c.countries.some((x) => x !== "GB") && c.internationalPriceGBP !== null;

/** What Stripe Checkout is told. Pure, so the exact charge for a given bag is testable. */
export function stripeShipping(cfg: ShippingConfig, subtotalPence: number) {
  const uk = ukShippingRate(subtotalPence, cfg.freeThresholdGBP, cfg.ukStandardPriceGBP);
  const est = (d: ShippingConfig["deliveryDays"]) => (d ? { delivery_estimate: { minimum: { unit: "business_day" as const, value: d.min }, maximum: { unit: "business_day" as const, value: d.max } } } : {});
  const options = [
    { shipping_rate_data: { type: "fixed_amount" as const, fixed_amount: { amount: uk.amountPence, currency: "gbp" }, display_name: uk.label, ...est(cfg.deliveryDays) } },
  ];
  const abroad = internationalEnabled(cfg);
  if (abroad) options.push({ shipping_rate_data: { type: "fixed_amount" as const, fixed_amount: { amount: Math.round((cfg.internationalPriceGBP as number) * 100), currency: "gbp" }, display_name: "International delivery (outside the UK)", ...est(null) } });
  return {
    allowedCountries: cfg.countries,
    options,
    /** Kept with the hold so the paid order can be checked against what was offered (see commit_checkout). */
    expected: { shippingPence: uk.amountPence, internationalPence: abroad ? Math.round((cfg.internationalPriceGBP as number) * 100) : null, allowedCountries: cfg.countries },
  };
}
