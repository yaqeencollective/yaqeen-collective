"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { createClient } from "@/lib/supabase/client";
import { ASSET_KINDS, CLEARED, KIND_LABEL, MAX_BYTES, RIGHTS, RIGHTS_LABEL, orientationOf, type AssetKind, type Rights } from "@/lib/content-library";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, field } from "./ui";

type Asset = { id: string; kind: AssetKind; title: string; description: string | null; product_handles: string[]; tags: string[]; mime: string | null; bytes: number | null; width: number | null; height: number | null; duration_seconds: number | null; rights: Rights; rights_note: string | null; creator_handle: string | null; status: string; previewUrl: string | null; rights_owner?: string | null; can_repost?: boolean | null; can_edit?: boolean | null; can_website?: boolean | null; can_advertise?: boolean | null; restrictions?: string | null; rights_expires_on?: string | null };
type Data = { ready: boolean; rightsReady?: boolean; note?: string; assets: Asset[]; products: { handle: string; title: string }[]; offered?: { total: number; verticalVideos: number; otherVideos: number; photos: number; creatorContent: number; productsCovered: number } };

const select = "h-11 rounded border border-line-strong bg-black px-2 text-meta text-white";

/** The browser reads the file's own dimensions and length. They are advisory: the server checks the real bytes and size. */
function measure(file: File): Promise<{ width: number | null; height: number | null; durationSeconds: number | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file); const done = (v: { width: number | null; height: number | null; durationSeconds: number | null }) => { URL.revokeObjectURL(url); resolve(v); };
    const timer = setTimeout(() => done({ width: null, height: null, durationSeconds: null }), 8000);
    if (file.type.startsWith("video/")) {
      const v = document.createElement("video"); v.preload = "metadata"; v.muted = true;
      v.onloadedmetadata = () => { clearTimeout(timer); done({ width: v.videoWidth || null, height: v.videoHeight || null, durationSeconds: Number.isFinite(v.duration) ? Math.round(v.duration * 10) / 10 : null }); };
      v.onerror = () => { clearTimeout(timer); done({ width: null, height: null, durationSeconds: null }); };
      v.src = url;
    } else {
      const i = new Image();
      i.onload = () => { clearTimeout(timer); done({ width: i.naturalWidth || null, height: i.naturalHeight || null, durationSeconds: null }); };
      i.onerror = () => { clearTimeout(timer); done({ width: null, height: null, durationSeconds: null }); };
      i.src = url;
    }
  });
}

export function ContentLibraryScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/content-library");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<AssetKind>("vertical_video");
  const [title, setTitle] = useState("");
  const [product, setProduct] = useState("");
  const [tags, setTags] = useState("");
  const [rights, setRights] = useState<Rights>("own");
  const [rightsNote, setRightsNote] = useState("");
  const [creator, setCreator] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function upload() {
    if (!file) { setMsg("Choose a file first."); return; }
    if (file.size > MAX_BYTES) { setMsg("That file is over 50 MB. Compress it first (guide below)."); return; }
    setBusy(true); setMsg("Preparing…");
    const start = await adminFetch<{ id: string; path: string; token: string }>(token, "/api/admin/content-library", { method: "POST", body: { action: "start", kind, title, products: product ? [product] : [], tags: tags.split(",").map((t) => t.trim()).filter(Boolean), mime: file.type, bytes: file.size, rights, rightsNote, creatorHandle: creator } });
    if (!start.ok) { setBusy(false); setMsg(start.data.error ?? "Could not start the upload."); return; }
    setMsg("Uploading…");
    const up = await createClient().storage.from("content-library").uploadToSignedUrl(start.data.path, start.data.token, file, { contentType: file.type });
    if (up.error) { setBusy(false); setMsg("The upload failed. Try again."); return; }
    setMsg("Checking the file…");
    const m = await measure(file);
    const fin = await adminFetch(token, "/api/admin/content-library", { method: "POST", body: { action: "finish", id: start.data.id, ...m } });
    setBusy(false);
    setMsg(fin.ok ? "Uploaded. It stays pending until you approve it below." : fin.data.error ?? "The file was rejected.");
    if (fin.ok) { setTitle(""); setTags(""); setRightsNote(""); setFile(null); }
    reload();
  }
  async function patch(id: string, body: Record<string, unknown>) {
    const r = await adminFetch(token, "/api/admin/content-library", { method: "PATCH", body: { id, ...body } });
    setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); reload();
  }

  const o = data?.offered;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <p className="max-w-2xl text-meta text-silver">Your own footage and photographs for the Content agent to build videos and carousels from. Files are private. The agent never sees a file or a link, only the type, orientation, length, product and title, and only for assets you have approved with a rights decision. Nothing is deleted here: Retire hides an asset from the agent and the file stays in storage.</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && !data.ready ? <Empty>{data.note}</Empty> : (<>
          <div className="grid max-w-3xl grid-cols-2 gap-6 md:grid-cols-4">
            <Stat label="Offered to the agent" value={o?.total ?? 0} sub="approved and cleared" />
            <Stat label="Vertical videos" value={o?.verticalVideos ?? 0} tone={o && o.verticalVideos === 0 ? "warn" : undefined} sub={o && o.verticalVideos === 0 ? "needed for short video" : undefined} />
            <Stat label="Photographs" value={o?.photos ?? 0} />
            <Stat label="Products covered" value={o?.productsCovered ?? 0} />
          </div>

          <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void upload(); }}>
            <Field label="What is it?"><select value={kind} onChange={(e) => setKind(e.target.value as AssetKind)} className={select}>{ASSET_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></Field>
            <Field label="Title"><input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={field} /></Field>
            <Field label="Product (optional)" hint="Leave empty for brand-wide material."><select value={product} onChange={(e) => setProduct(e.target.value)} className={select}><option value="">Brand-wide</option>{(data?.products ?? []).map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}</select></Field>
            <Field label="Tags (comma separated)"><input value={tags} onChange={(e) => setTags(e.target.value)} className={field} /></Field>
            <Field label="How do we have the right to use it?"><select value={rights} onChange={(e) => setRights(e.target.value as Rights)} className={select}>{RIGHTS.map((r) => <option key={r} value={r}>{RIGHTS_LABEL[r]}</option>)}</select></Field>
            <Field label="Rights note (optional)"><input maxLength={300} value={rightsNote} onChange={(e) => setRightsNote(e.target.value)} className={field} /></Field>
            {kind === "creator_content" && <Field label="Creator handle" hint="Permission must be on record before you approve."><input required maxLength={60} value={creator} onChange={(e) => setCreator(e.target.value)} className={field} /></Field>}
            <label className={`${btn("outline", "sm")} cursor-pointer justify-self-start`}>{file ? file.name.slice(0, 40) : "Choose a file"}<input type="file" accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
            <p className="self-center text-fine text-ash">MP4, MOV or WebM video, or JPEG, PNG or WebP image. Up to 50 MB.</p>
            <button type="submit" disabled={busy} className={`${btn("primary", "md")} justify-self-start disabled:opacity-50`}>{busy ? "Working…" : "Upload"}</button>
          </form>
          <p role="status" className="min-h-6 text-meta text-silver">{msg}</p>

          {(data?.assets ?? []).length === 0 ? <Empty>The library is empty. Until vertical footage is added, the Content agent can only describe what needs filming.</Empty> : (
            <ul className="grid gap-8 md:grid-cols-2">
              {(data?.assets ?? []).map((a) => {
                const orient = orientationOf(a.width, a.height); const isVideo = a.mime?.startsWith("video/");
                const cleared = CLEARED.includes(a.rights);
                return (
                  <li key={a.id} className="grid grid-cols-[96px_minmax(0,1fr)] gap-4 border-t border-line pt-5">
                    <div className="aspect-[9/16] w-24 overflow-hidden bg-obsidian">
                      {a.previewUrl && (isVideo
                        ? <video src={a.previewUrl} preload="metadata" muted playsInline controls className="h-full w-full object-cover" />
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src={a.previewUrl} alt={a.title} loading="lazy" className="h-full w-full object-cover" />)}
                    </div>
                    <div className="grid content-start gap-2 text-meta">
                      <p className="font-medium text-white">{a.title}</p>
                      <p className="text-fine text-ash">{KIND_LABEL[a.kind]} · {orient}{a.duration_seconds ? ` · ${Math.round(a.duration_seconds)}s` : ""}{a.bytes ? ` · ${(a.bytes / 1048576).toFixed(1)} MB` : ""}</p>
                      <p className="text-fine text-ash">{a.product_handles.length ? a.product_handles.join(", ") : "Brand-wide"} · <span className={a.status === "approved" ? "text-white" : ""}>{a.status}</span></p>
                      {a.status !== "uploading" && a.status !== "rejected" && (<>
                        <label className="grid gap-1 text-fine text-ash">Rights<select value={a.rights} onChange={(e) => patch(a.id, { rights: e.target.value })} className={`${select} h-10`}>{RIGHTS.map((r) => <option key={r} value={r}>{RIGHTS_LABEL[r]}</option>)}</select></label>
                        {data?.rightsReady && <Permissions a={a} save={(b) => patch(a.id, b)} />}
                        <div className="flex flex-wrap gap-3">
                          {a.status !== "approved" && <button type="button" disabled={!cleared} onClick={() => patch(a.id, { status: "approved" })} className="min-h-11 text-white underline underline-offset-4 disabled:opacity-40 disabled:no-underline">Approve</button>}
                          {a.status === "approved" && <button type="button" onClick={() => patch(a.id, { status: "pending" })} className="min-h-11 text-silver underline-offset-4 hover:underline">Pause</button>}
                          {a.status !== "retired" && <button type="button" onClick={() => patch(a.id, { status: "retired" })} className="min-h-11 text-silver underline-offset-4 hover:underline">Retire</button>}
                          {a.status === "retired" && <button type="button" onClick={() => patch(a.id, { status: "pending" })} className="min-h-11 text-silver underline-offset-4 hover:underline">Restore</button>}
                        </div>
                      </>)}
                      {a.status === "rejected" && <p className="text-fine text-ash">{a.rights_note ?? "The file was rejected."}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <details className="max-w-3xl border-t border-line pt-5 text-meta text-silver">
            <summary className="cursor-pointer text-white">How to prepare vertical video (under 50 MB)</summary>
            <p className="mt-3">Film upright, 1080 by 1920, 15 to 30 seconds, in daylight, with the product clearly in frame. If a clip is too large, compress it on your computer with the free tool ffmpeg:</p>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap bg-obsidian p-3 text-fine text-silver">ffmpeg -i input.mov -vf scale=1080:-2 -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 128k -movflags +faststart output.mp4</pre>
            <p className="mt-3">Keep the full-quality originals on your own drive. Only upload footage you or a creator with written permission made, and record how we have the right to use it before approving.</p>
          </details>
        </>)}
      </Async>
    </div>
  );
}

export function ContentLibraryApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <ContentLibraryScreen token={token} />}</AdminScreen>;
}

const TRI = [["", "Not recorded"], ["yes", "Yes"], ["no", "No"]] as const;
const tri = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "");
const toBool = (v: string) => (v === "yes" ? true : v === "no" ? false : null);

/** What this piece of media may be used for. Not recorded counts as not permitted for anything made by someone else. */
function Permissions({ a, save }: { a: Asset; save: (b: Record<string, unknown>) => void }) {
  const [owner, setOwner] = useState(a.rights_owner ?? ""); const [restr, setRestr] = useState(a.restrictions ?? ""); const [until, setUntil] = useState(a.rights_expires_on ?? "");
  const [v, setV] = useState({ canRepost: tri(a.can_repost), canEdit: tri(a.can_edit), canWebsite: tri(a.can_website), canAdvertise: tri(a.can_advertise) });
  const own = a.rights === "own";
  return (
    <details className="text-fine text-ash">
      <summary className="min-h-11 cursor-pointer py-3 text-silver">Usage permissions{own ? " (our own footage: always usable)" : ""}</summary>
      <div className="grid gap-3 pb-2">
        <label className="grid gap-1">Who owns it<input className={`${field} h-10`} maxLength={120} value={owner} onChange={(e) => setOwner(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          {([["canRepost", "May repost"], ["canEdit", "May edit"], ["canWebsite", "May use on the website"], ["canAdvertise", "May use in adverts"]] as const).map(([k, label]) => (
            <label key={k} className="grid gap-1">{label}<select className={`${select} h-10`} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })}>{TRI.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select></label>))}
        </div>
        <label className="grid gap-1">Restrictions<input className={`${field} h-10`} maxLength={500} value={restr} onChange={(e) => setRestr(e.target.value)} /></label>
        <label className="grid gap-1">Permission ends on<input type="date" className={`${field} h-10`} value={until} onChange={(e) => setUntil(e.target.value)} /></label>
        <div><button type="button" className="min-h-11 text-white underline underline-offset-4" onClick={() => save({ rightsOwner: owner, restrictions: restr, rightsExpiresOn: until || null, canRepost: toBool(v.canRepost), canEdit: toBool(v.canEdit), canWebsite: toBool(v.canWebsite), canAdvertise: toBool(v.canAdvertise) })}>Save permissions</button></div>
      </div>
    </details>
  );
}
