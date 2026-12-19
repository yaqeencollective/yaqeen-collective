import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_SHIPPING, mergeShipping, type ShippingConfig } from "./shipping-config";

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
