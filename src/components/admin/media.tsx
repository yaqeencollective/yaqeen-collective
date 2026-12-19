"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { createClient } from "@/lib/supabase/client";
import { Field, field } from "./ui";

type Img = { id: string; url: string; alt: string | null; role: string; position: number; original_path: string | null; products: { handle: string; title: string } | null };
const ROLES = ["front", "back", "detail", "worn", "flat", "lifestyle", "film"];

export function MediaScreen({ token }: { token: string }) {
  const [handle, setHandle] = useState("");
  const products = useAdminGet<{ products: { handle: string; title: string }[] }>(token, "/api/admin/catalogue");
  const { data, loading, error, reload } = useAdminGet<{ images: Img[] }>(token, handle ? `/api/admin/media?handle=${handle}` : null);
  const [msg, setMsg] = useState("");
  const [role, setRole] = useState("front");
  const [alt, setAlt] = useState("");
  /** Sends the file straight to storage (no size limit from the web server), then attaches it. `replaceId` swaps it in place of an existing photo. */
  async function upload(file: File, replaceId?: string) {
    setMsg(replaceId ? "Replacing…" : "Uploading…");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setMsg("Upload a JPEG, PNG or WebP image."); return; }
    if (file.size > 25 * 1024 * 1024) { setMsg("Images must be under 25 MB."); return; }
    const sign = await adminFetch(token, "/api/admin/media", { method: "POST", body: { action: "sign", handle, contentType: file.type, size: file.size } });
    if (!sign.ok) { setMsg(sign.data.error ?? "Could not start the upload."); return; }
    const { path, originalToken, publicToken } = sign.data as { path: string; originalToken: string; publicToken: string };
    const store = createClient().storage;
    const o = await store.from("media-originals").uploadToSignedUrl(path, originalToken, file, { contentType: file.type });
    if (o.error) { setMsg("Could not store the original."); return; }
    const p = await store.from("product-images").uploadToSignedUrl(path, publicToken, file, { contentType: file.type, cacheControl: "31536000" });
    if (p.error) { setMsg("Could not publish the image."); return; }
    const done = await adminFetch(token, "/api/admin/media", { method: "POST", body: { action: "finalize", handle, path, replaceId: replaceId ?? null, role: replaceId ? null : role, alt: replaceId ? null : alt } });
    setMsg(done.ok ? (replaceId ? "Replaced. The previous photo is detached, not deleted, and the original of both is kept." : "Uploaded. The original is kept privately.") : done.data.error ?? "Upload failed.");
    if (done.ok) { setAlt(""); reload(); }
  }
  async function patch(id: string, body: Record<string, unknown>) { const r = await adminFetch(token, "/api/admin/media", { method: "PATCH", body: { id, ...body } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); }
  async function detach(id: string) { if (!window.confirm("Remove this photo from the product? The file itself is kept in storage.")) return; const r = await adminFetch(token, `/api/admin/media?id=${id}`, { method: "DELETE" }); setMsg(r.ok ? "Removed from the product." : r.data.error ?? "Could not remove."); if (r.ok) reload(); }
  const imgs = (data?.images ?? []).slice().sort((a, b) => a.position - b.position);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <p className="max-w-2xl text-meta text-silver">Upload your own photographs only. The full-resolution original is stored privately and never overwritten; removing or replacing a photo here only detaches the old one from the product, so nothing is lost. Replace keeps the same position, role and description. Roles tell the shop which picture is the front, back, detail or worn view.</p>
      <Field label="Product"><select value={handle} onChange={(e) => setHandle(e.target.value)} className="h-11 max-w-sm rounded border border-line-strong bg-black px-2 text-meta text-white"><option value="">Choose a product…</option>{products.data?.products.map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}</select></Field>
      {handle && (<>
        <form className="grid max-w-xl gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
          <Field label="Role"><select value={role} onChange={(e) => setRole(e.target.value)} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white">{ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></Field>
          <Field label="Describe the photo (alt text)"><input maxLength={200} value={alt} onChange={(e) => setAlt(e.target.value)} className={field} /></Field>
          <label className={`${btn("outline", "sm")} cursor-pointer justify-self-start`}>Choose a photo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></label>
          <p className="self-center text-fine text-ash">JPEG, PNG or WebP, up to 25 MB. Full resolution is fine.</p>
        </form>
        <p role="status" className="min-h-6 text-meta text-silver">{msg}</p>
        <Async loading={loading} error={error} retry={reload}>
          {imgs.length === 0 ? <Empty>No photographs on this product yet.</Empty> : (
            <ul className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {imgs.map((i, n) => (
                <li key={i.id} className="grid content-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.url} alt={i.alt ?? ""} className="aspect-[4/5] w-full object-cover" loading="lazy" />
                  <label className="grid gap-1 text-fine text-ash">Role<select value={i.role} onChange={(e) => patch(i.id, { role: e.target.value })} className="h-10 rounded border border-line-strong bg-black px-2 text-meta text-white">{ROLES.map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
                  <div className="flex gap-3 text-meta">
                    <button type="button" disabled={n === 0} onClick={() => patch(i.id, { position: Math.max(0, i.position - 1) })} className="min-h-11 text-silver underline-offset-4 hover:underline disabled:opacity-40" aria-label="Move earlier">Earlier</button>
                    <button type="button" onClick={() => patch(i.id, { position: i.position + 1 })} className="min-h-11 text-silver underline-offset-4 hover:underline" aria-label="Move later">Later</button>
                    <label className="inline-flex min-h-11 cursor-pointer items-center text-silver underline-offset-4 hover:text-white hover:underline">Replace<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Replace this photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, i.id); e.target.value = ""; }} /></label>
                    <button type="button" onClick={() => detach(i.id)} className="min-h-11 text-silver underline-offset-4 hover:text-white hover:underline">Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Async>
      </>)}
    </div>
  );
}

export function MediaApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <MediaScreen token={token} />}</AdminScreen>;
}
