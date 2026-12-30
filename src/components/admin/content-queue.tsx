"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";
import type { View } from "@/lib/content-queue";
type Hist = { ref: string; arabic: string; date: string; id: string; title: string; platform: string; status: string };

type Ref = { id: string; url: string | null; category: string; title: string | null; note: string | null; important: boolean; created_at: string };
type Data = { items: View[]; references: Ref[]; categories: string[]; history?: Hist[] };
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
  const qp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null; const deepId = qp?.get("content") ?? null; const [filter, setFilter] = useState(deepId ? "all" : qp?.get("filter") === "today" ? "today" : "upcoming"); const [platform, setPlatform] = useState("all"); const [msg, setMsg] = useState(""); const [mode, setMode] = useState<"flick" | "list">("flick"); const [at, setAt] = useState(0); const touch = useRef<number | null>(null); const [sub, setSub] = useState<"queue" | "import" | "refs" | "inspiration">(initialShare ? "inspiration" : "queue");
  const shown = useMemo(() => (data?.items ?? []).filter((i) => (platform === "all" || i.platform === platform) && (filter === "all" ? true : filter === "today" ? i.today : filter === "upcoming" ? i.status !== "published" && i.status !== "skipped" : i.status === filter)), [data, filter, platform]);
  const groups = useMemo(() => { const g = new Map<string, View[]>(); for (const i of shown) g.set(i.date, [...(g.get(i.date) ?? []), i]); return [...g.entries()]; }, [shown]);
  useEffect(() => { if (!deepId) return; const k = shown.findIndex((x) => x.id === deepId); if (k >= 0) setAt(k); }, [deepId, shown]);
  const last = Math.max(0, shown.length - 1); const cur = Math.min(at, last);
  const go = (d: number) => setAt((n) => Math.min(last, Math.max(0, Math.min(n, last) + d)));
  useEffect(() => { if (mode !== "flick" || sub !== "queue") return; const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest("input,textarea,select")) return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  const counts = useMemo(() => { const c: Record<string, number> = { all: 0 }; for (const i of data?.items ?? []) if (i.status !== "published" && i.status !== "skipped") { c.all++; c[i.platform] = (c[i.platform] ?? 0) + 1; } return c; }, [data]);
  const set = async (id: string, status: string, url?: string) => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/content", { method: "POST", body: { op: "set_status", id, status, url } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  const act = async (body: Record<string, unknown>) => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/content", { method: "POST", body }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  return (
    <div className="grid gap-8">
      <div className="flex gap-2 overflow-x-auto" role="tablist">{([["queue", "Post queue"], ["import", "Import weekly content"], ["refs", "References"], ["inspiration", "Inspiration library"]] as const).map(([k, l]) => <button key={k} onClick={() => setSub(k)} className={`press min-h-11 shrink-0 rounded-full px-4 text-meta font-medium ${sub === k ? "bg-white text-black" : "text-silver"}`}>{l}</button>)}</div>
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
                <ul><Card key={shown[cur].id} i={shown[cur]} set={set} act={act} token={token} /></ul>
              </div>
            )}
            {mode === "list" && groups.map(([d, list]) => <section key={d}><h3 className="t-h3 text-white">{day(d)}{list[0].today && <span className="ml-3 text-meta text-gold">Today</span>}</h3><ul className="mt-4 grid gap-6">{list.map((i) => <Card key={i.id} i={i} set={set} act={act} token={token} />)}</ul></section>)}
          </>
        )}
        {data && sub === "import" && <ImportPanel token={token} reload={reload} />}
        {data && sub === "refs" && <References data={data} />}
        {data && sub === "inspiration" && <Inspiration token={token} data={data} reload={reload} initialShare={initialShare} />}
      </Async>
    </div>
  );
}

const dims = (i: View) => (/story/i.test(i.kind) || i.platform === "tiktok" || i.platform === "youtube" ? "1080 × 1920 (9:16)" : i.platform === "email" ? "email" : "1080 × 1350 (4:5)");
const VER: [string, string][] = [["pending", "Pending"], ["verified", "Verified (I reviewed the sources)"], ["needs_research", "Needs further religious research"], ["needs_scholar", "Needs scholar review"], ["needs_fact_check", "Needs factual confirmation"], ["needs_permission", "Needs sharing permission"], ["rejected", "Rejected"]];
function Workflow({ i, act }: { i: View; act: (b: Record<string, unknown>) => void }) {
  const w = i.workflow!; const chip = (l: string, v: string, good: boolean) => <span className={`rounded-full border px-3 py-1 ${good ? "border-gold text-gold" : "border-line text-silver"}`}>{l}: {v}</span>;
  return (
    <div className="grid gap-3 rounded border border-line p-4 text-meta">
      <div className="flex flex-wrap gap-2">{chip("Verification", w.religious ? w.verificationLabel : "No religious content", !w.religious || w.verification === "verified")}{chip("Creative", w.creative.replace("_", " "), w.creative === "done")}{chip("Approval", w.approval.replace("_", " "), w.approval === "approved")}{chip("Publishing", w.publishing, w.publishing === "published")}<span className="rounded-full border border-line px-3 py-1 text-ash">Revision {w.revision}</span></div>
      {w.note && <p className="text-silver">Note: {w.note}</p>}
      {i.workflow && (w.brief.visualDirection || w.brief.productionInstructions) && <details className="text-silver"><summary className="cursor-pointer">Creative brief</summary><p className="mt-2 whitespace-pre-wrap">{[w.brief.graphicText && `Text: ${w.brief.graphicText}`, w.brief.visualDirection && `Visual: ${w.brief.visualDirection}`, w.brief.productionInstructions && `Production: ${w.brief.productionInstructions}`, w.brief.productPlacement && `Product: ${w.brief.productPlacement}`, w.brief.permissions && `Permissions: ${w.brief.permissions}`, w.brief.dependencies && `Dependencies: ${w.brief.dependencies}`].filter(Boolean).join("\n")}</p></details>}
      <div className="grid gap-2 sm:grid-cols-2">
        {w.religious && <label className="grid gap-1 text-silver">Religious verification<select className={`${field} !h-11`} value={w.verification} onChange={(e) => act({ op: "workflow", id: i.id, field: "verification", value: e.target.value })}>{VER.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        <label className="grid gap-1 text-silver">Artwork<select className={`${field} !h-11`} value={w.creative} onChange={(e) => act({ op: "workflow", id: i.id, field: "creative", value: e.target.value })}><option value="not_started">Not started</option><option value="in_production">In production</option><option value="done">Finished and checked</option></select></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={btn("primary", "md")} onClick={() => act({ op: "workflow", id: i.id, field: "approval", value: "approved" })}>Approve</button>
        <button className={btn("outline", "md")} onClick={() => { const note = window.prompt("What needs to change?") ?? ""; if (note.trim()) act({ op: "workflow", id: i.id, field: "approval", value: "revision_requested", note }); }}>Request changes</button>
        <button className={btn("outline", "md")} onClick={() => act({ op: "workflow", id: i.id, field: "approval", value: "rejected" })}>Reject</button>
        <button className={btn("outline", "md")} onClick={() => { const v = window.prompt("New date and time (UK), for example 2027-01-05 07:30", `${i.date} ${i.time}`) ?? ""; const m = /^(\d{4}-\d{2}-\d{2})\s+([0-2]\d:[0-5]\d)$/.exec(v.trim()); if (m) act({ op: "workflow", id: i.id, field: "schedule", date: m[1], time: m[2] }); }}>Reschedule</button>
      </div>
    </div>
  );
}

function Card({ i, set, act, token }: { token: string; i: View; set: (id: string, s: string, url?: string) => void; act: (body: Record<string, unknown>) => void }) {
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
      {i.refs.length > 0 && <details className="rounded border border-line"><summary className="press min-h-11 cursor-pointer px-4 py-3 text-meta font-medium text-white">View sources ({i.refs.length})</summary><div className="grid gap-3 p-4 pt-0 text-meta">{i.refs.map((r) => <div key={r.ref} className="grid gap-1"><p className="text-white">Evidence: {r.ref} <span className={r.verified ? "text-gold" : "text-white"}>· {r.verified ? "verified" : "NOT verified"}</span></p>{r.grade && <p className="text-silver">Grade: {r.grade}</p>}{r.translator && <p className="text-silver">Translation: {r.translator}</p>}{r.consulted && <p className="text-silver">Consulted: {r.consulted}</p>}{r.note && <p className="text-silver">Note: {r.note}</p>}{r.claims && <p className="text-silver">Claim type: {r.claims.join(", ")}</p>}{r.tafsir && <details className="text-silver"><summary className="cursor-pointer">Tafsir consulted: {r.tafsir.work}</summary><p className="mt-2">{r.tafsir.excerpt}…</p></details>}{r.checkStatus && <p className="text-gold">{r.checkStatus}</p>}{r.arabic && <p dir="rtl" className="text-silver">{r.arabic}</p>}<p className="flex flex-wrap gap-x-4">{r.urls.map((u) => <a key={u} className="underline" href={u} target="_blank" rel="noopener noreferrer">Open the source</a>)}</p></div>)}</div></details>}
      <p className="text-fine text-ash">Format: {dims(i)}. Publish {day(i.date)}, {i.time} UK.</p>
      {i.workflow && <Workflow i={i} act={act} />}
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

const SAMPLE = `{\n  "package": { "id": "week-2027-01-04", "weekStart": "2027-01-04", "generatedBy": "ChatGPT project" },\n  "items": [ { "id": "mon-wa-1", "date": "2027-01-04", "time": "07:30", "platform": "whatsapp", "title": "…", "caption": "…", "reference": "Sahih al-Bukhari 6406", "arabic": "…", "translation": "…", "translator": "…", "grade": "Sahih", "sources": ["https://sunnah.com/bukhari:6406"], "claimTypes": ["direct quotation", "translation"] } ]\n}`;
function ImportPanel({ token, reload }: { token: string; reload: () => void }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [out, setOut] = useState<null | { error?: string; preview?: boolean; errors?: number; missing?: number; warnings?: number; emailed?: boolean; result?: { added: number; revised: number; unchanged: number; backToVerification: number }; package?: { id: string }; items?: { id: string; title: string; platform: string; date: string; action: string; revision: number; religiousChanged: boolean; issues: { level: string; text: string }[] }[] }>(null);
  const run = async (op: "preview" | "commit") => { setBusy(true); const r = await adminFetch(token, "/api/admin/editorial", { method: "POST", body: { op, text } }); setBusy(false); setOut(r.ok ? r.data : { error: r.data.error ?? "Could not import." }); if (r.ok && op === "commit") reload(); };
  return (
    <div className="grid max-w-3xl gap-5">
      <p className="text-meta text-silver">Paste the weekly package from the ChatGPT project (JSON or Markdown), or upload the file. Check it first: nothing is imported until you press Import, nothing is approved automatically, and any change to religious text sends that item back to verification. Format: docs/EDITORIAL_IMPORT.md.</p>
      <textarea className={`${field} !h-64 py-3 font-mono text-fine`} value={text} onChange={(e) => setText(e.target.value)} placeholder={SAMPLE} aria-label="Weekly package" />
      <div className="flex flex-wrap items-center gap-3"><label className={`${btn("outline", "md")} cursor-pointer`}>Upload file<input type="file" accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} /></label>
        <button className={btn("primary", "md")} disabled={busy || !text.trim()} onClick={() => run("preview")}>Check package</button>
        <button className={btn("outline", "md")} disabled={busy || !text.trim() || !out || !out.preview || Boolean(out.errors)} onClick={() => run("commit")}>Import</button></div>
      {out?.error && <p role="alert" className="text-meta text-gold">{out.error}</p>}
      {out?.items && <div className="grid gap-3 text-meta"><p className="text-white">{out.preview ? "Preview" : "Imported"}: {out.package?.id}. {out.errors} errors, {out.missing} missing details, {out.warnings} warnings.{out.result && ` New ${out.result.added}, revised ${out.result.revised}, unchanged ${out.result.unchanged}, sent back to verification ${out.result.backToVerification}.`}{out.emailed ? " Weekly email sent." : ""}</p>
        <ul className="grid gap-3 border-t border-line">{out.items.map((it) => <li key={it.id} className="border-b border-line py-3"><p className="text-white">{it.title} <span className="text-ash">· {PL[it.platform] ?? it.platform} · {it.date} · {it.action}{it.action !== "new" ? ` (revision ${it.revision})` : ""}{it.religiousChanged ? " · religious text changed" : ""}</span></p>{it.issues.map((x, n) => <p key={n} className={x.level === "error" ? "text-gold" : "text-silver"}>{x.level}: {x.text}</p>)}</li>)}</ul></div>}
    </div>
  );
}
function References({ data }: { data: Data }) {
  const [q, setQ] = useState(""); const list = (data.history ?? []).filter((h) => !q.trim() || `${h.ref} ${h.title} ${h.date} ${h.arabic}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid max-w-3xl gap-4">
      <p className="text-meta text-silver">Every Qur'an and hadith reference used or scheduled, newest first. Search before approving anything: the same reference should not return within 90 days without a reason.</p>
      <input className={field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a reference, surah, hadith number or title" aria-label="Search references" />
      <ul className="border-t border-line">{list.map((h, n) => <li key={`${h.id}-${n}`} className="border-b border-line py-3 text-meta"><p className="text-white">{h.ref}</p><p className="text-silver">{h.title} · {PL[h.platform] ?? h.platform} · {h.date} · {h.status}</p></li>)}{!list.length && <li className="py-6 text-ash">No matches.</li>}</ul>
    </div>
  );
}
