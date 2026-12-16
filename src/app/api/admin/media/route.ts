import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { randomUUID } from "node:crypto";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { IMAGE_ROLES, UPLOAD_MAX_BYTES, UPLOAD_TYPES, parseMediaFinalize, parseMediaPatch, parseMediaSign, sniffImage, UUID } from "@/lib/admin-commerce";

/**
 * Product photography. The uploaded file is checked by its bytes (not its name or declared type), the untouched ORIGINAL goes to the
 * private `media-originals` bucket and is never overwritten or deleted by this route, and the public copy goes to `product-images`.
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const handle = new URL(req.url).searchParams.get("handle");
    let q = db.from("product_images").select("id,product_id,url,alt,role,position,storage_path,original_path,products(handle,title)").order("position").limit(1000);
    if (handle) { const { data: p } = await db.from("products").select("id").eq("handle", handle).maybeSingle(); if (!p) return NextResponse.json({ images: [] }); q = q.eq("product_id", p.id); }
    const { data, error } = await q;
    if (error) return bad("Could not load images.", 500);
    return NextResponse.json({ images: data ?? [], roles: IMAGE_ROLES });
  });
}

/**
 * Large photographs go straight from the browser to Storage (the function body limit on Vercel is about 4.5 MB, far below studio photography):
 *   JSON {action:"sign"}     -> two one-time upload tokens (private original + public copy) for a fresh, unguessable path.
 *   JSON {action:"finalize"} -> checks the uploaded bytes really are an image, then attaches it (or swaps it in place of `replaceId`).
 * Nothing is ever overwritten (each upload has a new path) and a replaced image is only detached, so it can be put back.
 */
async function direct(db: AdminDb, userId: string, body: Record<string, unknown>): Promise<Response> {
  {
    if (body.action === "sign") {
      const p = parseMediaSign(body);
      if (!p.ok) return bad(p.error);
      const { data: prod } = await db.from("products").select("id").eq("handle", p.row.handle).maybeSingle();
      if (!prod) return bad("Product not found.", 404);
      const path = `${p.row.handle}/${randomUUID()}.${p.row.ext}`;
      const [o, pub] = await Promise.all([db.storage.from("media-originals").createSignedUploadUrl(path), db.storage.from("product-images").createSignedUploadUrl(path)]);
      if (o.error || pub.error || !o.data || !pub.data) return bad("Could not start the upload.", 500);
      return NextResponse.json({ ok: true, path, originalToken: o.data.token, publicToken: pub.data.token, contentType: p.row.contentType });
    }
    const f = parseMediaFinalize(body);
    if (!f.ok) return bad(f.error);
    const { handle, path, alt, replaceId } = f.row;
    const { data: prod } = await db.from("products").select("id").eq("handle", handle).maybeSingle();
    if (!prod) return bad("Product not found.", 404);
    const url = db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    // The bytes decide what the file is, never the name or the declared type. A file that is not an image is removed from the public bucket.
    const head = await fetch(url, { headers: { Range: "bytes=0-31" }, cache: "no-store" }).then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : null)).catch(() => null);
    if (!head || !sniffImage(head)) { await db.storage.from("product-images").remove([path]); return bad("That file is not a JPEG, PNG or WebP image.", 422); }
    const name = path.split("/")[1];
    const kept = await db.storage.from("media-originals").list(handle, { search: name, limit: 1 });
    if (kept.error || !kept.data?.some((x: { name: string }) => x.name === name)) return bad("The original did not finish uploading. Try again.", 422);
    let position: number; let role = f.row.role; let altText = alt;
    let old: { id: string; role: string; alt: string | null; position: number } | null = null;
    if (replaceId) {
      const { data } = await db.from("product_images").select("id,role,alt,position").eq("id", replaceId).eq("product_id", prod.id).maybeSingle();
      if (!data) return bad("The image to replace was not found on this product.", 404);
      old = data; position = data.position; role = role ?? data.role; altText = altText ?? data.alt;
    } else {
      const { count } = await db.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", prod.id);
      position = count ?? 0; role = role ?? "front";
    }
    const { data: row, error } = await db.from("product_images").insert({ product_id: prod.id, storage_path: path, original_path: path, url, alt: altText, role, position }).select("id").single();
    if (error) return bad("Could not save the image record.", 500);
    if (old) {
      const del = await db.from("product_images").delete().eq("id", old.id);
      await audit(db, userId, "media.replace", handle, { id: row.id, replaced: old.id, role, position, detachFailed: Boolean(del.error) });
    } else await audit(db, userId, "media.upload", handle, { id: row.id, role, direct: true });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true, id: row.id, url, replaced: old?.id ?? null });
  }
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    if ((req.headers.get("content-type") ?? "").includes("application/json")) {
      const body = await req.json().catch(() => null) as { action?: unknown } | null;
      if (body && (body.action === "sign" || body.action === "finalize")) return direct(db, userId, body as Record<string, unknown>);
      return bad("Unknown action.");
    }
    const form = await req.formData().catch(() => null);
    const file = form?.get("file"); const handle = String(form?.get("handle") ?? ""); const role = String(form?.get("role") ?? "front"); const alt = String(form?.get("alt") ?? "").slice(0, 200);
    if (!(file instanceof File)) return bad("Choose an image.");
    if (!/^[a-z0-9][a-z0-9-]{0,100}$/.test(handle)) return bad("Choose a product.");
    if (!(IMAGE_ROLES as readonly string[]).includes(role)) return bad("Unknown role.");
    if (file.size === 0 || file.size > UPLOAD_MAX_BYTES) return bad("Images must be under 8 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type || !UPLOAD_TYPES[type]) return bad("Upload a JPEG, PNG or WebP image.");
    const { data: prod } = await db.from("products").select("id").eq("handle", handle).maybeSingle();
    if (!prod) return bad("Product not found.", 404);
    const name = `${handle}/${randomUUID()}.${UPLOAD_TYPES[type]}`;
    const orig = await db.storage.from("media-originals").upload(name, bytes, { contentType: type, upsert: false });
    if (orig.error) return bad("Could not store the original.", 500);
    const pub = await db.storage.from("product-images").upload(name, bytes, { contentType: type, upsert: false, cacheControl: "31536000" });
    if (pub.error) return bad("Could not publish the image.", 500);
    const url = db.storage.from("product-images").getPublicUrl(name).data.publicUrl;
    const { count } = await db.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", prod.id);
    const { data: row, error } = await db.from("product_images").insert({ product_id: prod.id, storage_path: name, original_path: name, url, alt: alt || null, role, position: count ?? 0 }).select("id").single();
    if (error) return bad("Could not save the image record.", 500);
    await audit(db, userId, "media.upload", handle, { id: row.id, role, bytes: bytes.length });
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true, id: row.id, url });
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseMediaPatch(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const { error } = await db.from("product_images").update(p.row.patch).eq("id", p.row.id);
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "media.edit", p.row.id, p.row.patch);
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}

/** Removes the image from the product only. The public copy and the private original stay in Storage so nothing is lost by a misclick. */
export async function DELETE(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!UUID.test(id)) return bad("Choose an image.");
    const { error } = await db.from("product_images").delete().eq("id", id);
    if (error) return bad("Could not remove.", 500);
    await audit(db, userId, "media.detach", id);
    revalidateTag("products", "max");
    return NextResponse.json({ ok: true });
  });
}
