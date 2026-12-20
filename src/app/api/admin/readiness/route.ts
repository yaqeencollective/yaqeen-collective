import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { applyReadiness, emptyReadiness, founderStatus, isPrivateTag, margins, parseCommercialPatch, parseReadinessPatch, publicationBlockers, readCommercial, readReadiness } from "@/lib/readiness";

const HANDLE = /^[a-z0-9][a-z0-9-]{0,120}$/;
const slug = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

/** Every product with its readiness record, founder status, supplier and cost figures, margins, and what still blocks it from sale. Admin only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const { data, error } = await db.from("products").select("handle,title,type,status,tags,lifecycle,purchasable,metadata,product_variants(inventory_quantity,price_amount),product_images(id)").order("position").limit(500);
    if (error) return bad("Could not load products.", 500);
    const products = ((data ?? []) as Array<Record<string, unknown>>).map((p) => {
      const variants = (p.product_variants as Array<{ inventory_quantity: number | null; price_amount: string | number | null }>) ?? [];
      const counted = variants.filter((v) => typeof v.inventory_quantity === "number").length;
      const prices = variants.map((v) => Number(v.price_amount)).filter((n) => Number.isFinite(n) && n > 0);
      const retailPence = prices.length ? Math.round(Math.min(...prices) * 100) : null;
      const readiness = readReadiness(p.metadata);
      const commercial = readCommercial(p.metadata);
      const tags = (p.tags as string[]) ?? [];
      return {
        handle: p.handle, title: p.title, type: p.type, lifecycle: p.lifecycle, status: p.status, purchasable: p.purchasable, private: isPrivateTag(tags),
        founderStatus: founderStatus({ status: p.status as string, lifecycle: p.lifecycle as string, tags }, readiness),
        variants: variants.length, counted, photos: ((p.product_images as unknown[]) ?? []).length, retailPence, commercial, margins: margins(retailPence, commercial),
        readiness, blockers: publicationBlockers(readiness, counted),
      };
    });
    return NextResponse.json({ products });
  });
}

/** Add a private draft product (title and type only). It has no variants, no price and no photographs until the founder adds them, and it is never public. */
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const type = typeof body?.type === "string" ? body.type.trim().slice(0, 60) : "";
    if (title.length < 2 || title.length > 120) return bad("Give the product a name of 2 to 120 characters.");
    const base = slug(title);
    if (!base) return bad("That name has no usable letters or numbers.");
    let handle = base;
    for (let i = 2; i < 20; i++) {
      const { data: hit } = await db.from("products").select("id").eq("handle", handle).maybeSingle();
      if (!hit) break;
      handle = `${base}-${i}`;
    }
    const { error } = await db.from("products").insert({ handle, title, type: type || null, status: "draft", lifecycle: "concept", purchasable: false, tags: ["private"], metadata: { readiness: { ...emptyReadiness("researching"), updatedAt: new Date().toISOString() } } });
    if (error) return bad("Could not add the product.", 500);
    await audit(db, userId, "product.draft_created", handle, { title });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true, handle });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.handle !== "string" || !HANDLE.test(body.handle)) return bad("Choose a product.");
    const { data: prod } = await db.from("products").select("id,metadata,tags,status,lifecycle,purchasable").eq("handle", body.handle).maybeSingle();
    if (!prod) return bad("Product not found.", 404);
    const metadata: Record<string, unknown> = { ...((prod.metadata as Record<string, unknown> | null) ?? {}) };
    const update: Record<string, unknown> = {};
    const changed: string[] = [];

    if (body.stage !== undefined || body.checks !== undefined || body.notes !== undefined) {
      const p = parseReadinessPatch({ stage: body.stage, checks: body.checks, notes: body.notes });
      if (!p.ok) return bad(p.error);
      metadata.readiness = applyReadiness(readReadiness(prod.metadata), p.value); changed.push("readiness");
    }
    if (body.commercial !== undefined) {
      const c = parseCommercialPatch(body.commercial, readCommercial(prod.metadata));
      if (!c.ok) return bad(c.error);
      metadata.commercial = c.value; changed.push("commercial");
    }
    if (body.private !== undefined) {
      if (typeof body.private !== "boolean") return bad("Private must be true or false.");
      const tags = new Set<string>((prod.tags as string[]) ?? []);
      body.private ? tags.add("private") : tags.delete("private");
      update.tags = [...tags]; changed.push("visibility");
    }
    if (body.status !== undefined) {
      if (!["draft", "active", "archived"].includes(body.status as string)) return bad("Status must be draft, active or archived.");
      // Same rule as the product screen: something on sale is never moved to draft or archived silently.
      if ((body.status === "draft" || body.status === "archived") && prod.lifecycle === "live" && prod.purchasable) return bad("This product is on sale. Switch it off under Availability first.", 409);
      update.status = body.status; changed.push("status");
    }
    if (!changed.length) return bad("Nothing to change.");
    const { error } = await db.from("products").update({ ...update, metadata, updated_at: new Date().toISOString() }).eq("id", prod.id);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "product.pipeline", body.handle, { changed });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}
