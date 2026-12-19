import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { EXT, UUID, kindMatchesMime, parseFinish, parsePatch, parseStart, sniffMedia, toLibrary, libraryCoverage, type AssetKind, type AssetRow, type Rights } from "@/lib/content-library";

/**
 * Content library: the founder's own footage and photographs. Files go straight from the browser to a PRIVATE bucket through a
 * single-use signed upload (a serverless route cannot carry a video body), then `finish` checks the file's real bytes. Nothing
 * here deletes a file: "retire" hides an asset from the agent and the originals stay in storage.
 */
const BUCKET = "content-library";
const RIGHTS_COLUMNS = ",rights_owner,can_repost,can_edit,can_website,can_advertise,restrictions,rights_expires_on";
const COLUMNS = "id,kind,title,description,product_handles,tags,storage_path,mime,bytes,width,height,duration_seconds,rights,rights_note,creator_handle,status,approved_at,created_at";

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    // Usage permissions (migration 023) are optional: without them the library still works and shows that permissions are not recorded.
    let rightsReady = true;
    let { data, error } = await db.from("content_assets").select(COLUMNS + RIGHTS_COLUMNS).order("created_at", { ascending: false }).limit(300);
    if (error) { rightsReady = false; ({ data, error } = await db.from("content_assets").select(COLUMNS).order("created_at", { ascending: false }).limit(300)); }
    if (error) return NextResponse.json({ assets: [], ready: false, note: "The content library is not set up yet (migration 019)." });
    const rows = (data ?? []) as (AssetRow & { storage_path: string; mime: string | null; status: string })[];
    // Short-lived signed links so the founder can preview their own files; never stored, never sent to an agent.
    const withUrls = await Promise.all(rows.slice(0, 60).map(async (r) => {
      if (r.status === "uploading" || r.status === "rejected") return { ...r, previewUrl: null };
      const s = await db.storage.from(BUCKET).createSignedUrl(r.storage_path, 3600);
      return { ...r, previewUrl: (s.data?.signedUrl as string | undefined) ?? null };
    }));
    const rest = rows.slice(60).map((r) => ({ ...r, previewUrl: null }));
    const { data: prods } = await db.from("products").select("handle,title").eq("available", true).order("position").limit(80);
    return NextResponse.json({ ready: true, rightsReady, assets: [...withUrls, ...rest], products: prods ?? [], offered: libraryCoverage(toLibrary(rows)) });
  });
}

/** Step 1 (`action: "start"`): validate the details, reserve the row and hand back a single-use upload slot. Step 2 (`finish`): verify the bytes. */
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null);
    const action = body && typeof body === "object" ? (body as { action?: unknown }).action : null;
    if (action === "start") {
      const p = parseStart(body);
      if (!p.ok) return bad(p.error);
      const r = p.row;
      const path = `${r.kind}/${randomUUID()}.${EXT[r.mime]}`;
      const { data: row, error } = await db.from("content_assets").insert({ kind: r.kind, title: r.title, description: r.description, product_handles: r.products, tags: r.tags, storage_path: path, mime: r.mime, bytes: r.bytes, rights: r.rights, rights_note: r.rightsNote, creator_handle: r.creatorHandle, status: "uploading", created_by: userId }).select("id").single();
      if (error || !row) return bad("Could not start the upload.", 500);
      const slot = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (slot.error || !slot.data) return bad("Could not create the upload slot.", 500);
      return NextResponse.json({ ok: true, id: row.id, path, token: slot.data.token });
    }
    if (action === "finish") {
      const f = parseFinish(body);
      if (!f.ok) return bad(f.error);
      const { data: row } = await db.from("content_assets").select("id,kind,storage_path,status").eq("id", f.row.id).maybeSingle();
      if (!row || row.status !== "uploading") return bad("Upload not found.", 404);
      const signed = await db.storage.from(BUCKET).createSignedUrl(row.storage_path, 60);
      const reject = async (why: string) => { await db.from("content_assets").update({ status: "rejected", rights_note: why.slice(0, 300), updated_at: new Date().toISOString() }).eq("id", row.id); return bad(why); };
      if (signed.error || !signed.data) return reject("The file did not arrive. Try again.");
      // Only the first bytes are read: enough to know what the file really is, light enough for a serverless route.
      const head = await fetch(signed.data.signedUrl, { headers: { Range: "bytes=0-63" } }).catch(() => null);
      if (!head || !(head.ok || head.status === 206)) return reject("The file did not arrive. Try again.");
      const bytes = new Uint8Array(await head.arrayBuffer());
      const total = Number(/\/(\d+)$/.exec(head.headers.get("content-range") ?? "")?.[1] ?? head.headers.get("content-length"));
      const mime = sniffMedia(bytes);
      if (!mime) return reject("That is not a supported video or image file.");
      if (!kindMatchesMime(row.kind as AssetKind, mime)) return reject("The file does not match the type you chose.");
      const patch: Record<string, unknown> = { status: "pending", mime, width: f.row.width, height: f.row.height, duration_seconds: mime.startsWith("video/") ? f.row.durationSeconds : null, updated_at: new Date().toISOString() };
      if (Number.isInteger(total) && total > 0) patch.bytes = total;
      const { error } = await db.from("content_assets").update(patch).eq("id", row.id);
      if (error) return bad("Could not save the asset.", 500);
      await audit(db, userId, "content_library.upload", row.id, { kind: row.kind, mime, bytes: patch.bytes ?? null });
      return NextResponse.json({ ok: true, id: row.id });
    }
    return bad("Unknown action.");
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = await req.json().catch(() => null);
    const id = body && typeof body === "object" ? (body as { id?: unknown }).id : null;
    if (typeof id !== "string" || !UUID.test(id)) return bad("Choose an asset.");
    const { data: cur } = await db.from("content_assets").select("kind,rights,creator_handle,status").eq("id", id).maybeSingle();
    if (!cur) return bad("Asset not found.", 404);
    const p = parsePatch(body, { kind: cur.kind as AssetKind, rights: cur.rights as Rights, creator_handle: cur.creator_handle, status: cur.status });
    if (!p.ok) return bad(p.error);
    const patch = { ...p.row.patch, ...(p.row.approving ? { approved_by: userId } : {}) };
    const { error } = await db.from("content_assets").update(patch).eq("id", id);
    if (error) return bad(Object.keys(patch).some((k) => /^(rights_owner|can_|restrictions|rights_expires_on)/.test(k)) ? "Usage permissions need database update 023, which has not been applied yet." : "Could not save.", 500);
    await audit(db, userId, p.row.approving ? "content_library.approve" : "content_library.edit", id, { fields: Object.keys(p.row.patch).filter((k) => k !== "updated_at") });
    return NextResponse.json({ ok: true });
  });
}
