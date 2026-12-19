import { publicationBlockers, readReadiness } from "@/lib/readiness";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseProductPatch } from "@/lib/admin-validate";

/** Availability switches: lifecycle, purchasable, pre-order, low-stock threshold. These are the owner's launch controls; every change is logged. */
export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseProductPatch(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    // Switching a product on for sale is gated: every readiness check ticked and a counted quantity recorded. Switching off is always allowed.
    if (p.row.patch.purchasable === true || p.row.patch.lifecycle === "live") {
      const { data: prod } = await db.from("products").select("metadata,purchasable,lifecycle,product_variants(inventory_quantity)").eq("handle", p.row.handle).maybeSingle();
      if (!prod) return bad("Product not found.", 404);
      const wasOn = prod.lifecycle === "live" && prod.purchasable === true;
      if (!wasOn) {
        const counted = ((prod.product_variants as Array<{ inventory_quantity: number | null }>) ?? []).filter((v) => typeof v.inventory_quantity === "number").length;
        const blockers = publicationBlockers(readReadiness(prod.metadata), counted);
        if (blockers.length) return bad(`Not ready for sale: ${blockers.join("; ")}.`, 409);
      }
    }
    const { error } = await db.from("products").update(p.row.patch).eq("handle", p.row.handle);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "product.availability", p.row.handle, p.row.patch);
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}
