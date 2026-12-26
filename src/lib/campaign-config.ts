import "server-only";
import { applySettings, getCampaign, parseCampaignSettings, type Campaign } from "./campaign";

/**
 * The effective campaign: public-safe defaults (data/campaigns.json) with the founder's PRIVATE settings (prices, state, dates, allocation, switches)
 * layered on top from site_content key `config.campaigns`. Read fresh every time (early access must never run on stale rules). Any failure to
 * read falls back to the defaults, whose purchase switches are off.
 */
export async function loadCampaign(key: unknown): Promise<Campaign | null> {
  const base = getCampaign(key); if (!base) return null;
  if (process.env.COMMERCE_PROVIDER === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { createServerClient } = await import("./supabase/server");
      const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.campaigns").maybeSingle();
      if (data) { const p = parseCampaignSettings(data.value); if (p.ok) return applySettings(base, p.value[base.key]); }
    } catch { /* defaults */ }
  }
  return base;
}
