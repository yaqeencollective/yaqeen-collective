import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseProductPatch } from "@/lib/admin-validate";

/** Availability switches: lifecycle, purchasable, pre-order, low-stock threshold. These are the owner's launch controls; every change is logged. */
export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseProductPatch(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const { error } = await db.from("products").update(p.row.patch).eq("handle", p.row.handle);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "product.availability", p.row.handle, p.row.patch);
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}
