import "server-only";
import { parseCommunityConfig, type CommunityConfig } from "./community";

/** Official WhatsApp links, set by the founder in Admin > Community. Absent until supplied: nothing is ever invented. */
export async function loadCommunityConfig(): Promise<CommunityConfig> {
  const empty: CommunityConfig = { whatsappChannelUrl: null, whatsappGroupUrl: null };
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return empty;
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.community").maybeSingle();
    const p = parseCommunityConfig(data?.value ?? {}); return p.ok ? p.value : empty;
  } catch { return empty; }
}
