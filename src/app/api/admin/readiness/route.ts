import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { applyReadiness, parseReadinessPatch, publicationBlockers, readReadiness } from "@/lib/readiness";

const HANDLE = /^[a-z0-9][a-z0-9-]{0,120}$/;

/** Every product with its readiness record, what still blocks it from sale, and how many variants have a counted quantity. Admin only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const { data, error } = await db.from("products").select("handle,title,type,lifecycle,purchasable,metadata,product_variants(inventory_quantity),product_images(id)").order("position").limit(500);
    if (error) return bad("Could not load products.", 500);
    const products = ((data ?? []) as Array<Record<string, unknown>>).map((p) => {
      const variants = (p.product_variants as Array<{ inventory_quantity: number | null }>) ?? [];
      const counted = variants.filter((v) => typeof v.inventory_quantity === "number").length;
      const readiness = readReadiness(p.metadata);
      return { handle: p.handle, title: p.title, type: p.type, lifecycle: p.lifecycle, purchasable: p.purchasable, variants: variants.length, counted, photos: ((p.product_images as unknown[]) ?? []).length, readiness, blockers: publicationBlockers(readiness, counted) };
    });
    return NextResponse.json({ products });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.handle !== "string" || !HANDLE.test(body.handle)) return bad("Choose a product.");
    const p = parseReadinessPatch(body);
    if (!p.ok) return bad(p.error);
    const { data: prod } = await db.from("products").select("id,metadata").eq("handle", body.handle).maybeSingle();
    if (!prod) return bad("Product not found.", 404);
    const next = applyReadiness(readReadiness(prod.metadata), p.value);
    const metadata = { ...((prod.metadata as Record<string, unknown> | null) ?? {}), readiness: next };
    const { error } = await db.from("products").update({ metadata, updated_at: new Date().toISOString() }).eq("id", prod.id);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "product.readiness", body.handle, { stage: next.stage, checks: next.checks });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true, readiness: next });
  });
}
