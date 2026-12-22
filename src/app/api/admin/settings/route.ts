import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseSettings } from "@/lib/admin-commerce";
import { mergeIntl } from "@/lib/intl-shipping";
import { mergeShipping } from "@/lib/shipping-config";
import content from "../../../../../data/content.json";

/** Commercial and site settings the owner may change: shipping (the single source Stripe, the bag and the pages all read) and the announcement strip. Whitelisted keys only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const { data } = await db.from("site_content").select("key,value").in("key", ["config.shipping", "config.shipping_intl", "config.announcement"]);
    const rows = Object.fromEntries(((data ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
    return NextResponse.json({
      shipping: mergeShipping(rows["config.shipping"]),
      intl: mergeIntl(rows["config.shipping_intl"]),
      announcement: rows["config.announcement"] ?? (content as { config?: { announcement?: unknown } }).config?.announcement ?? { enabled: false, text: "", href: null },
    });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseSettings(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const { error } = await db.from("site_content").upsert({ key: p.row.key, value: p.row.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "settings.update", p.row.key, { value: p.row.value as Record<string, unknown> });
    revalidateTag("settings", "max"); revalidateTag("content", "max");
    return NextResponse.json({ ok: true });
  });
}
