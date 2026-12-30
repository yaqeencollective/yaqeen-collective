"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";
import type { View } from "@/lib/content-queue";

type Ref = { id: string; url: string | null; category: string; title: string | null; note: string | null; important: boolean; created_at: string };
type Data = { items: View[]; references: Ref[]; categories: string[] };
const PL: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube Shorts", email: "Email" };
const CHIP: Record<string, string> = { draft: "text-gold", ready: "text-white", published: "text-ash", skipped: "text-ash" };
const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** Copies text; falls back to a hidden textarea for older mobile browsers. */
async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } }
/** Phones: the share sheet offers "Save Image" / "Save to Photos". Elsewhere: a normal download. */
async function saveAsset(src: string, name: string) {
  try {
    const blob = await (await fetch(src)).blob(); const file = new File([blob], name, { type: blob.type });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file] }); return; }
  } catch { /* fall through to the plain download */ }
  const a = document.createElement("a"); a.href = src; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

export function ContentQueue({ token, initialShare }: { token: string; initialShare?: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/content");
  const [filter, setFilter] = useState("upcoming"); const [platform, setPlatform] = useState("all"); const [msg, setMsg] = useState(""); const [mode, setMode] = useState<"flick" | "list">("flick"); const [at, setAt] = useState(0); const touch = useRef<number | null>(null); const [sub, setSub] = useState<"queue" | "inspiration">(initialShare ? "inspiration" : "queue");
  const shown = useMemo(() => (data?.items ?? []).filter((i) => (platform === "all" || i.platform === platform) && (filter === "all" ? true : filter === "today" ? i.today : filter === "upcoming" ? i.status !== "published" && i.status !== "skipped" : i.status === filter)), [data, filter, platform]);
  const groups = useMemo(() => { const g = new Map<string, View[]>(); for (const i of shown) g.set(i.date, [...(g.get(i.date) ?? []), i]); return [...g.entries()]; }, [shown]);
  const last = Math.max(0, shown.length - 1); const cur = Math.min(at, last);
  const go = (d: number) => setAt((n) => Math.min(last, Math.max(0, Math.min(n, last) + d)));
  useEffect(() => { if (mode !== "flick" || sub !== "queue") return; const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest("input,textarea,select")) return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  const counts = useMemo(() => { const c: Record<string, number> = { all: 0 }; for (const i of data?.items ?? []) if (i.status !== "published" && i.status !== "skipped") { c.all++; c[i.platform] = (c[i.platform] ?? 0) + 1; } return c; }, [data]);
  const set = async (id: string, status: string, url?: string) => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/content", { method: "POST", body: { op: "set_status", id, status, url } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  return (
    <div className="grid gap-8">
      <div className="flex gap-2"><button onClick={() => setSub("queue")} className={`press min-h-11 rounded-full px-4 text-meta font-medium ${sub === "queue" ? "bg-white text-black" : "text-silver"}`}>Post queue</button><button onClick={() => setSub("inspiration")} className={`press min-h-11 rounded-full px-4 text-meta font-medium ${sub === "inspiration" ? "bg-white text-black" : "text-silver"}`}>Inspiration library</button></div>
      <Async loading={loading} error={error} retry={reload}>
        {data && sub === "queue" && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Platform">{[["all", "All"], ...Object.entries(PL)].map(([k, l]) => <button key={k} onClick={() => { setPlatform(k); setAt(0); }} className={`press min-h-11 shrink-0 rounded-full px-4 text-meta font-medium ${platform === k ? "bg-white text-black" : "border border-line text-silver"}`}>{l}{counts[k] ? ` · ${counts[k]}` : ""}</button>)}</div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter">{[["upcoming", "To do"], ["today", "Today"], ["draft", "Needs approval"], ["published", "Published"], ["all", "Everything"]].map(([k, l]) => <button key={k} onClick={() => { setFilter(k); setAt(0); }} className={`press min-h-10 rounded-full border px-4 text-meta ${filter === k ? "border-white text-white" : "border-line text-silver"}`}>{l}</button>)}
              <span className="ml-auto flex gap-1 text-meta"><button onClick={() => setMode("flick")} className={`press min-h-10 px-3 ${mode === "flick" ? "text-white underline underline-offset-4" : "text-silver"}`}>Flick through</button><button onClick={() => setMode("list")} className={`press min-h-10 px-3 ${mode === "list" ? "text-white underline underline-offset-4" : "text-silver"}`}>List</button></span></div>
            <p role="status" className="text-meta text-silver">Times are UK. Prepared is not published: mark an item published only after you have posted it. {msg}</p>
            {!shown.length && <Empty>Nothing here.</Empty>}
            {mode === "flick" && shown.length > 0 && (
              <div style={{ touchAction: "pan-y" }} onPointerDown={(e) => { touch.current = e.clientX; }} onPointerUp={(e) => { if (touch.current === null) return; const d = e.clientX - touch.current; touch.current = null; if (Math.abs(d) > 70) go(d < 0 ? 1 : -1); }}>
                <div className="mb-4 flex items-center justify-between gap-3"><button className={btn("outline", "md")} disabled={cur === 0} onClick={() => go(-1)} aria-label="Previous post">Back</button><div className="text-center text-meta text-silver"><p className="text-white">{cur + 1} of {shown.length}</p><p>{day(shown[cur].date)}{shown[cur].today ? " · Today" : ""}</p></div><button className={btn("primary", "md")} disabled={cur === last} onClick={() => go(1)} aria-label="Next post">Next</button></div>
                <ul><Card key={shown[cur].id} i={shown[cur]} set={set} token={token} /></ul>
              </div>
            )}
            {mode === "list" && groups.map(([d, list]) => <section key={d}><h3 className="t-h3 text-white">{day(d)}{list[0].today && <span className="ml-3 text-meta text-gold">Today</span>}</h3><ul className="mt-4 grid gap-6">{list.map((i) => <Card key={i.id} i={i} set={set} token={token} />)}</ul></section>)}
          </>
        )}
        {data && sub === "inspiration" && <Inspiration token={token} data={data} reload={reload} initialShare={initialShare} />}
      </Async>
    </div>
  );
}

function Card({ i, set, token }: { token: string; i: View; set: (id: string, s: string, url?: string) => void }) {
  const [done, setDone] = useState("");
  const flash = (t: string) => { setDone(t); setTimeout(() => setDone(""), 1800); };
  const fullCaption = [i.caption, i.hashtags.join(" "), i.link && !i.caption.includes(i.link) ? "" : ""].filter(Boolean).join("\n\n");
  return (
    <li className="grid gap-4 border-t border-line pt-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta"><span className="font-medium text-white">{PL[i.platform]}</span><span className="text-silver">{i.kind}</span><span className="text-silver">{i.time} UK</span><span className={`ml-auto uppercase tracking-[0.15em] ${CHIP[i.status]}`}>{i.overdue ? "Overdue · " : ""}{i.status === "draft" ? "Needs approval" : i.status}</span></div>
      <h4 className="text-row text-white">{i.title}</h4>
      {i.hook && <p className="text-meta text-silver"><span className="text-ash">Hook: </span>{i.hook}</p>}
      {i.assets.length > 0 && <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">{i.assets.map((a, n) => (
        <div key={a.src} className="shrink-0"><div className="h-44 w-auto overflow-hidden rounded bg-obsidian">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={a.src} alt={a.label} className="h-44 w-auto" loading="lazy" /></div>
          <button className={`${btn("outline", "md")} mt-2 w-full`} onClick={() => saveAsset(a.src, `yaqeen-${i.id}-${n + 1}.png`)}>Save image{i.assets.length > 1 ? ` ${n + 1}` : ""}</button></div>))}</div>}
      <div className="rounded border border-line p-4 text-meta text-silver"><p className="whitespace-pre-wrap">{i.caption}</p>{i.hashtags.length > 0 && <p className="mt-3 text-ash">{i.hashtags.join(" ")}</p>}</div>
      <div className="flex flex-wrap gap-2">
        <button className={btn("primary", "md")} onClick={async () => flash((await copy(fullCaption)) ? "Caption copied" : "Copy failed")}>Copy caption</button>
        {i.link && <button className={btn("outline", "md")} onClick={async () => flash((await copy(i.link as string)) ? "Link copied" : "Copy failed")}>Copy link</button>}
        {i.platform === "email" && <button className={btn("outline", "md")} onClick={async () => { const r = await adminFetch(token, "/api/admin/content", { method: "POST", body: { op: "test_email", id: i.id } }); flash(r.ok ? "Test sent to you" : r.data.error ?? "Could not send"); }}>Send me a test</button>}
        <span role="status" className="self-center text-meta text-gold">{done}</span>
      </div>
      {i.refs.length > 0 && <div className="grid gap-3 rounded border border-line p-4 text-meta">{i.refs.map((r) => <div key={r.ref} className="grid gap-1"><p className="text-white">Evidence: {r.ref} <span className={r.verified ? "text-gold" : "text-white"}>· {r.verified ? "verified" : "NOT verified"}</span></p>{r.grade && <p className="text-silver">Grade: {r.grade}</p>}{r.translator && <p className="text-silver">Translation: {r.translator}</p>}{r.consulted && <p className="text-silver">Consulted: {r.consulted}</p>}{r.note && <p className="text-silver">Note: {r.note}</p>}{r.arabic && <p dir="rtl" className="text-silver">{r.arabic}</p>}<p className="flex flex-wrap gap-x-4">{r.urls.map((u) => <a key={u} className="underline" href={u} target="_blank" rel="noopener noreferrer">Open the source</a>)}</p></div>)}</div>}
      {i.blocked && <p className="text-meta text-gold">{i.blocked}: it cannot be marked ready until checked.</p>}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {i.status === "draft" && <button className={btn("primary", "md")} disabled={Boolean(i.blocked)} onClick={() => set(i.id, "ready")}>Approve</button>}
        {i.status !== "published" && <button className={btn(i.status === "ready" ? "primary" : "outline", "md")} onClick={() => { const url = window.prompt("Paste the post link if you have one (optional)") ?? ""; set(i.id, "published", url); }}>Mark published</button>}
        {i.status !== "skipped" && i.status !== "published" && <button className={btn("outline", "md")} onClick={() => set(i.id, "skipped")}>Skip</button>}
        {(i.status === "published" || i.status === "skipped") && <button className={btn("outline", "md")} onClick={() => set(i.id, "ready")}>Undo</button>}
        {i.publishedUrl && <a className="self-center text-meta underline" href={i.publishedUrl} target="_blank" rel="noopener noreferrer">View post</a>}
      </div>
    </li>
  );
}

function Inspiration({ token, data, reload, initialShare }: { token: string; data: Data; reload: () => void; initialShare?: string }) {
  const [f, setF] = useState({ url: /^https?:\/\//.test(initialShare ?? "") ? initialShare ?? "" : "", note: /^https?:\/\//.test(initialShare ?? "") ? "" : initialShare ?? "", category: "", important: false }); const [msg, setMsg] = useState("");
  const add = async () => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/content", { method: "POST", body: { op: "add_reference", ...f, category: f.category || undefined } }); setMsg(r.ok ? "Saved to the library." : r.data.error ?? "Could not save."); if (r.ok) { setF({ url: "", note: "", category: "", important: false }); reload(); } };
  return (
    <div className="grid max-w-2xl gap-8">
      <p className="text-meta text-silver">Add any Reel, Short, TikTok, website, prompt or screenshot link, with what you like about it. It is saved permanently and used to guide original Yaqeen work; nothing is copied. On Android, install the app and use Share, then Yaqeen.</p>
      <div className="grid gap-4"><Field label="Link"><input className={field} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://" inputMode="url" /></Field>
        <Field label="What do you like about it?"><textarea className={`${field} !h-28 py-3`} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <Field label="Category"><select className={field} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Choose automatically</option>{data.categories.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}</select></Field>
        <label className="flex items-center gap-3 text-meta text-silver"><input type="checkbox" checked={f.important} onChange={(e) => setF({ ...f, important: e.target.checked })} /> Particularly important</label>
        <div className="flex items-center gap-4"><button className={btn("primary", "md")} onClick={add}>Save to library</button><span role="status" className="text-meta text-silver">{msg}</span></div></div>
      <ul className="border-t border-line">{data.references.map((r) => <li key={r.id} className="border-b border-line py-4 text-meta"><p className="text-ash">{r.category.replace(/_/g, " ")}{r.important ? " · important" : ""}</p>{r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="break-all text-white underline">{r.title || r.url}</a>}{r.note && <p className="mt-1 text-silver">{r.note}</p>}</li>)}{!data.references.length && <li className="py-6 text-ash">No references yet.</li>}</ul>
    </div>
  );
}
