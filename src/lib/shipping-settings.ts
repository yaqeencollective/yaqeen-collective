import "server-only";
import { readFileSync } from "node:fs";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_SHIPPING, mergeShipping, type ShippingConfig } from "./shipping-config";
import { defaultIntlConfig, mergeIntl, offeredCountries, type IntlConfig } from "./intl-shipping";
import { readCommercial } from "./readiness";

/** Server loader: the dashboard's stored override over the provisional defaults. Cached; the settings API revalidates tag "settings". */
export async function getShippingConfig(): Promise<ShippingConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");
  if (process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("./supabase/server");
      const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.shipping").maybeSingle();
      if (data) return mergeShipping(data.value);
    } catch { /* defaults */ }
  }
  return DEFAULT_SHIPPING;
}

/** Fresh read for the checkout API, which must never charge a stale rate. */
export async function loadShippingConfigFresh(): Promise<ShippingConfig> {
  if (process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("./supabase/server");
      const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.shipping").maybeSingle();
      if (data) return mergeShipping(data.value);
    } catch { /* defaults */ }
  }
  return DEFAULT_SHIPPING;
}

/** Test-only: a JSON file {config, weights} replaces the database values. Never honoured on Production. */
function intlFixture(): { config: unknown; weights?: Record<string, number> } | null {
  if (!process.env.INTL_SHIPPING_FIXTURE || process.env.VERCEL_ENV === "production") return null;
  try { return JSON.parse(readFileSync(process.env.INTL_SHIPPING_FIXTURE, "utf8")); } catch { return null; }
}

/** International shipping settings (rates, zones, countries). Defaults to everything OFF. Fresh read: checkout must never use stale rates. */
export async function loadIntlConfigFresh(): Promise<IntlConfig> {
  const fx = intlFixture();
  if (fx) return mergeIntl(fx.config);
  if (process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("./supabase/server");
      const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.shipping_intl").maybeSingle();
      if (data) return mergeIntl(data.value);
    } catch { /* defaults: international off */ }
  }
  return defaultIntlConfig();
}

/** Packed weight of one unit by product handle (products.metadata.commercial.weightG). Missing = unknown, never guessed. */
export async function loadWeightsByHandle(): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const fx = intlFixture();
  if (fx) { for (const [h, w] of Object.entries(fx.weights ?? {})) out.set(h, w); return out; }
  if (process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("./supabase/server");
      const { data } = await createServerClient().from("products").select("handle, metadata");
      for (const r of data ?? []) { const w = readCommercial(r.metadata).weightG; if (w) out.set(String(r.handle), w); }
    } catch { /* none known */ }
  }
  return out;
}

/** Destinations shown in the bag's country picker (cached; the settings API revalidates "settings"). Empty = UK only. */
export async function getOfferedCountries(): Promise<{ code: string; name: string }[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");
  const cfg = await loadIntlConfigFresh();
  return offeredCountries(cfg).map(({ code, name }) => ({ code, name }));
}

/** Public facts for the delivery and returns pages: enabled destinations and the customs notes the founder wrote for each. Cached. */
export async function getIntlPublic(): Promise<{ name: string; dutiesNote: string }[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");
  const cfg = await loadIntlConfigFresh();
  return offeredCountries(cfg).map(({ code, name }) => ({ name, dutiesNote: cfg.countries[code].dutiesNote }));
}
