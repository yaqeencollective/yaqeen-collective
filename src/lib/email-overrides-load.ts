import "server-only";
import { cleanOverride, type Override } from "./email-overrides";
import type { TemplateKind } from "./campaign-emails";
import { entryOf } from "./email-store";
/** The founder's saved copy for one template, or {} (defaults) on any problem. Never throws. */
export async function loadOverride(kind: TemplateKind): Promise<Override> {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return {};
  try {
    const { createServerClient } = await import("./supabase/server");
    const { data } = await createServerClient().from("site_content").select("value").eq("key", "config.email_templates").maybeSingle();
    const c = cleanOverride(entryOf(data?.value as Record<string, unknown> | null, kind).published); return c.ok ? c.value : {};
  } catch { return {}; }
}
