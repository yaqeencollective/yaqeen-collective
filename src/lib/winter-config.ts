import "server-only";
import { DEFAULT_GUIDE, parseSizeGuide, type SizeGuide } from "./size-guide";
import { DEFAULT_PLAN, parsePlan, type InventoryPlan } from "./winter-inventory";

/** Founder-editable Winter settings from site_content (size guide, purchasing plan). Any failure falls back to the defaults, which are DRAFT and show nothing to customers. */
async function read(key: string): Promise<unknown> {
  if (process.env.COMMERCE_PROVIDER !== "supabase" || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try { const { createServerClient } = await import("./supabase/server"); const { data } = await createServerClient().from("site_content").select("value").eq("key", key).maybeSingle(); return data?.value ?? null; } catch { return null; }
}
export async function loadSizeGuide(): Promise<SizeGuide> { const v = await read("config.size_guide"); const p = v ? parseSizeGuide(v) : null; return p?.ok ? p.value : DEFAULT_GUIDE; }
export async function loadInventoryPlan(): Promise<InventoryPlan> { const v = await read("config.winter_inventory"); const p = v ? parsePlan(v) : null; return p?.ok ? p.value : DEFAULT_PLAN; }
