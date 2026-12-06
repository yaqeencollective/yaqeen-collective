import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseGiftBox, parseGiftPreset, parseGiftSettings } from "@/lib/admin-validate";

/** Gift boxes, presets and the master purchasing switch. Turning purchasing on is logged and takes effect on the next request (checkout never caches it). */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { kind?: string; value?: unknown } | null;
    const table = b?.kind === "settings" ? "gift_settings" : b?.kind === "box" ? "gift_boxes" : b?.kind === "preset" ? "gift_presets" : null;
    if (!table) return bad("Unknown request.");
    const p = b!.kind === "settings" ? parseGiftSettings(b!.value) : b!.kind === "box" ? parseGiftBox(b!.value) : parseGiftPreset(b!.value);
    if (!p.ok) return bad(p.error);
    const { error } = await db.from(table).upsert(p.row, { onConflict: b!.kind === "preset" ? "key" : b!.kind === "box" ? "id" : "id" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, `gifts.${b!.kind}`, String(p.row.id ?? p.row.key ?? "settings"), p.row);
    revalidateTag("gifts", "max");
    return NextResponse.json({ ok: true });
  });
}
