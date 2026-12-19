import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseProductEdit } from "@/lib/admin-commerce";

/** Product copy, status, prices and SKUs. Availability switches (lifecycle, purchasable, pre-order) stay in /api/admin/products with their own rules. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const { data, error } = await db.from("products").select("id,handle,title,subtitle,summary,body,status,kind,featured,lifecycle,purchasable,preorder_enabled,product_variants(id,title,sku,price_amount,compare_at_price,inventory_quantity),product_images(id,url,role,position)").order("position").limit(500);
    if (error) return bad("Could not load products.", 500);
    return NextResponse.json({ products: data ?? [] });
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseProductEdit(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const { handle, patch, variants } = p.row;
    const { data: prod } = await db.from("products").select("id,lifecycle,purchasable,status").eq("handle", handle).maybeSingle();
    if (!prod) return bad("Product not found.", 404);
    // Publishing is deliberate: a product that can be bought must not be moved back to draft or archived silently.
    if ((patch.status === "draft" || patch.status === "archived") && prod.lifecycle === "live" && prod.purchasable) return bad("This product is on sale. Switch it off under Availability first.", 409);
    if (Object.keys(patch).length) {
      const { error } = await db.from("products").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", prod.id);
      if (error) return bad("Could not save the product.", 500);
    }
    for (const v of variants) {
      const { data: updated, error } = await db.from("product_variants").update(v.patch).eq("id", v.id).eq("product_id", prod.id).select("id");
      if (error) return bad(String(error.message ?? "").includes("sku") ? "That SKU is already used by another variant." : "Could not save a variant.", error.code === "23505" ? 409 : 500);
      if (!updated?.length) return bad("A variant does not belong to this product.", 400);
    }
    await audit(db, userId, "product.edit", handle, { fields: Object.keys(patch), variants: variants.map((v) => ({ id: v.id, fields: Object.keys(v.patch) })) });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}
