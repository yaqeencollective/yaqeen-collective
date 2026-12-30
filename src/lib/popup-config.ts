import "server-only";
import { parsePopupConfig, type PopupConfig } from "./popup";
import { loadCommunityConfig } from "./community-config";

/** Raw settings (admin) or null when the database is not connected. */
export async function loadPopupSettings(): Promise<PopupConfig | null> {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.popup").maybeSingle();
    return parsePopupConfig(data?.value ?? {});
  } catch { return null; }
}
/** What visitors may see: only when live, and the join button is never a dead link (the Channel link must be set). */
export async function loadPublicPopup(): Promise<PopupConfig | null> {
  const cfg = await loadPopupSettings(); if (!cfg || cfg.status !== "live") return null;
  if (cfg.ctaTarget === "whatsapp_channel" && cfg.phase === "milestone" && !(await loadCommunityConfig()).whatsappChannelUrl) return null;
  return cfg;
}
