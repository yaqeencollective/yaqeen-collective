"use client";
/* eslint-disable @next/next/no-img-element -- the preview is a blob: URL drawn on demand, which next/image cannot optimise */

import { useCallback, useEffect, useRef, useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, useAdminGet } from "./admin-frame";
import { Field, field } from "./ui";
import type { Post, Item } from "./acquisition";
import { itemLinesFromDeck } from "@/lib/carousel/deck";
import type { Deck, Slide } from "@/lib/carousel/spec";

const API = "/api/admin/acquisition/carousel";
type Studio = { title: string; deck: Deck; photos: { ref: string; label: string }[]; templates: { key: string; label: string }[]; sizes: { key: string; label: string }[] };

export function CarouselStudio({ token, items, busy, post }: { token: string; items: Item[]; busy: boolean; post: Post }) {
  const carousels = items.filter((i) => i.format === "carousel");
  const [id, setId] = useState("");
  return (
    <section aria-labelledby="ac-car" className="grid gap-6">
      <div>
        <h2 id="ac-car" className="t-sub">Carousel studio</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Pick a carousel from the calendar, edit its slides, choose a layout and one of our own product photographs, preview it and download the finished images. They are drawn on this server in Inter, black and white, with no AI model and no cost. Nothing is posted.</p>
        {carousels.length === 0 ? <div className="mt-4"><Empty>No carousel in the calendar yet. Create a carousel item in the Content tab, or run the Content Agent.</Empty></div> : (
          <div className="mt-4 max-w-md"><Field label="Carousel"><select className={field} value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose…</option>{carousels.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field></div>)}
      </div>
      {id && <Editor key={id} token={token} itemId={id} item={carousels.find((c) => c.id === id)!} busy={busy} post={post} />}
    </section>
  );
}

function Editor({ token, itemId, item, busy, post }: { token: string; itemId: string; item: Item; busy: boolean; post: Post }) {
  const { data, loading, error, reload } = useAdminGet<Studio>(token, `${API}?itemId=${itemId}`);
  return <Async loading={loading} error={error} retry={reload}>{data && <Body s={data} token={token} itemId={itemId} item={item} busy={busy} post={post} />}</Async>;
}

function Body({ s, token, itemId, item, busy, post }: { s: Studio; token: string; itemId: string; item: Item; busy: boolean; post: Post }) {
  const [deck, setDeck] = useState<Deck>(s.deck); const [at, setAt] = useState(0); const [preview, setPreview] = useState(""); const [err, setErr] = useState(""); const [drawing, setDrawing] = useState(false);
  const slide = deck.slides[at] ?? deck.slides[0];
  const set = (patch: Partial<Slide>) => setDeck((d) => ({ ...d, slides: d.slides.map((x, i) => (i === at ? { ...x, ...patch } : x)) }));
  const render = useCallback(async (format: "png" | "zip", index: number) => {
    const res = await fetch(API, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ deck, slide: index, format, itemId }) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error ?? "Could not draw it."); }
    return res.blob();
  }, [deck, token, itemId]);
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setDrawing(true);
      try { const blob = await render("png", at); if (n === seq.current) { setErr(""); setPreview((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); }); } }
      catch (e) { if (n === seq.current) setErr((e as Error).message); } finally { if (n === seq.current) setDrawing(false); }
    }, 500);
    return () => clearTimeout(t);
  }, [render, at]);
  const download = async (format: "png" | "zip") => {
    try { const blob = await render(format, at); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = format === "zip" ? "carousel.zip" : `slide-${String(at + 1).padStart(2, "0")}.png`; a.click(); URL.revokeObjectURL(a.href); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  };
  const save = () => post({ op: "item.edit", id: itemId, fields: { shot_list: itemLinesFromDeck(deck), structure: `${deck.slides.length} slides` } }, "Slides saved to the calendar item.");
  const add = () => { if (deck.slides.length >= 10) return; setDeck({ ...deck, slides: [...deck.slides, { template: "statement", headline: "New slide" }] }); setAt(deck.slides.length); };
  const remove = () => { if (deck.slides.length <= 1) return; setDeck({ ...deck, slides: deck.slides.filter((_, i) => i !== at) }); setAt(Math.max(0, at - 1)); };
  const move = (d: -1 | 1) => { const j = at + d; if (j < 0 || j >= deck.slides.length) return; const sl = [...deck.slides]; [sl[at], sl[j]] = [sl[j], sl[at]]; setDeck({ ...deck, slides: sl }); setAt(j); };
  const needs = (...t: Slide["template"][]) => t.includes(slide.template);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="grid content-start gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Slides">
            {deck.slides.map((_, i) => <button key={i} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)} className={`press inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-meta ${i === at ? "bg-white text-black" : "border border-line-strong text-silver"}`}>{i + 1}</button>)}
          </div>
          <button type="button" className={btn("outline", "sm")} onClick={add} disabled={deck.slides.length >= 10}>Add slide</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Image size"><select className={field} value={deck.size} onChange={(e) => setDeck({ ...deck, size: e.target.value as Deck["size"] })}>{s.sizes.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}</select></Field>
          <Field label="Layout"><select className={field} value={slide.template} onChange={(e) => set({ template: e.target.value as Slide["template"] })}>{s.templates.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
          <Field label="Background"><select className={field} value={slide.theme ?? ""} onChange={(e) => set({ theme: (e.target.value || undefined) as Slide["theme"] })}><option value="">Automatic</option><option value="dark">Dark</option><option value="light">Light</option></select></Field>
          <Field label="Small line above (optional)"><input className={field} maxLength={40} value={slide.kicker ?? ""} onChange={(e) => set({ kicker: e.target.value || undefined })} /></Field>
        </div>
        <Field label="Headline"><input className={field} value={slide.headline} onChange={(e) => set({ headline: e.target.value })} /></Field>
        <Field label="Text (optional)"><textarea className={`${field} h-24 py-2`} maxLength={260} value={slide.body ?? ""} onChange={(e) => set({ body: e.target.value || undefined })} /></Field>
        {needs("steps") && <Field label="Numbered lines (one per line, 2 to 5)"><textarea className={`${field} h-28 py-2`} value={(slide.items ?? []).join("\n")} onChange={(e) => set({ items: e.target.value.split("\n").filter((x) => x.trim()).slice(0, 5) })} /></Field>}
        {needs("reminder") && <Field label="Source (reference and translation)" hint="A reminder must name where it comes from. Check it before you approve."><input className={field} maxLength={120} value={slide.source ?? ""} onChange={(e) => set({ source: e.target.value || undefined })} /></Field>}
        {needs("cta") && <Field label="Call to action"><input className={field} maxLength={40} value={slide.cta ?? ""} onChange={(e) => set({ cta: e.target.value || undefined })} /></Field>}
        {needs("compare") && <p className="text-fine text-ash">Comparison columns are edited in the saved deck file for now. Use another layout in this editor.</p>}
        <Field label="Photograph (our own product photographs only)"><select className={field} value={slide.image ?? ""} onChange={(e) => set({ image: e.target.value || undefined })}><option value="">None</option>{s.photos.map((p) => <option key={p.ref} value={p.ref}>{p.label}</option>)}</select></Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn("outline", "sm")} onClick={() => move(-1)} disabled={at === 0}>Move earlier</button>
          <button type="button" className={btn("outline", "sm")} onClick={() => move(1)} disabled={at === deck.slides.length - 1}>Move later</button>
          <button type="button" className={btn("outline", "sm")} onClick={remove} disabled={deck.slides.length <= 1}>Remove slide</button>
        </div>
      </div>
      <div className="grid content-start gap-4">
        <div className="relative overflow-hidden rounded border border-line bg-black/40" style={{ aspectRatio: deck.size === "tiktok_photo" ? "9/16" : deck.size === "instagram_square" ? "1/1" : "4/5" }}>
          {preview ? <img src={preview} alt={`Preview of slide ${at + 1}`} className={`h-full w-full object-contain transition-opacity ${drawing ? "opacity-60" : "opacity-100"}`} /> : <p className="p-4 text-meta text-ash">Drawing the preview…</p>}
        </div>
        <p role="status" aria-live="polite" className={`min-h-5 text-meta ${err ? "text-white" : "text-ash"}`}>{err || (drawing ? "Updating the preview…" : `Slide ${at + 1} of ${deck.slides.length}`)}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn("outline", "sm")} onClick={() => download("png")}>Download this slide</button>
          <button type="button" className={btn("primary", "sm")} onClick={() => download("zip")}>Download all (ZIP)</button>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={save}>Save to calendar</button>
          <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={async () => { const r = await post({ op: "item.edit", id: itemId, fields: { shot_list: itemLinesFromDeck(deck), structure: `${deck.slides.length} slides` } }, "Saved."); if (r.ok) post({ op: "item.stage", id: itemId, to: "ready_for_review" }, "Marked ready for review."); }}>Mark ready for review</button>
          <button type="button" disabled={busy || item.stage === "approved"} className={btn("primary", "sm")} onClick={async () => { const r = await post({ op: "item.edit", id: itemId, fields: { shot_list: itemLinesFromDeck(deck), structure: `${deck.slides.length} slides` } }, "Saved."); if (r.ok) post({ op: "item.approve", id: itemId, acknowledge: true }, "Approved. Export it from Publishing and results."); }}>Approve</button>
        </div>
        <p className="text-fine text-ash">Approving records that you have read every slide. Claim checks and the religious-content rules still apply and can stop an approval. The Content tab shows why.</p>
      </div>
    </div>
  );
}
