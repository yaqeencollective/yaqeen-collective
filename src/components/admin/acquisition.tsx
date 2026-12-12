"use client";

import { useMemo, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";
import { PILLARS, PILLAR_LABEL, STAGES, STAGE_LABEL, DEFAULT_WEIGHTS, allocatePillars, normaliseWeights, type Pillar } from "@/lib/acquisition/content";
import { ramadanCalendar } from "@/lib/acquisition/ramadan";
import { Creators, type CreatorRow, type ContactRow } from "./acquisition-creators";
import { Affiliates, Gifting } from "./acquisition-money";
import { Insights } from "./acquisition-insights";
import { CarouselStudio } from "./acquisition-carousel";

export type Post = (body: unknown, ok: string, url?: string) => Promise<{ ok: boolean; data: Record<string, unknown> }>;
type Version = { platform: string; caption: string; hashtags: string[]; warnings: string[]; ratio: string };
export type Item = {
  id: string; stage: string; pillar: Pillar; platform: string; format: string; title: string; hook: string | null; caption: string | null; script: string | null; cta: string | null;
  publish_on: string | null; religious: boolean; flags: string[]; blockers: string[]; versions: Version[]; publish_state: string; asset_ids: string[]; missing_footage: string | null; source: string; version: number;
};
type Settings = { pillar_weights: Record<Pillar, number>; weekly_target: number; ramadan_start: string | null; eid_al_fitr: string | null; dates_confirmed: boolean; dates_note: string | null } | null;
type Data = {
  ready: boolean; migration: string; items: Item[]; settings: Settings; creators: CreatorRow[]; contacts: ContactRow[]; terms: { id: string; creator_id: string; status: string }[];
  connections: { platform: string; status: string }[]; products: { handle: string; title: string; status: string }[];
};

const TABS = [["calendar", "Content"], ["carousel", "Carousel studio"], ["publishing", "Publishing and results"], ["creators", "Creators"], ["affiliates", "Affiliates"], ["gifting", "Gifting"], ["profit", "Profit and agents"], ["settings", "Ramadan and settings"]] as const;

export function AcquisitionApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <Screen token={token} />}</AdminScreen>;
}

function Screen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/acquisition");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("calendar");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const post: Post = async (body, ok, url = "/api/admin/acquisition") => {
    setBusy(true); setMsg("");
    const r = await adminFetch<Record<string, unknown>>(token, url, { method: "POST", body });
    setBusy(false);
    const detail = Array.isArray(r.data.blockers) && r.data.blockers.length > 1 ? ` (${(r.data.blockers as string[]).slice(1).join(" ")})` : "";
    setMsg(r.ok ? ok : `${r.data.error ?? "Could not save."}${detail}`);
    if (r.ok) reload();
    return { ok: r.ok, data: r.data as Record<string, unknown> };
  };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && !data.ready && <p role="status" className="max-w-2xl text-row text-white">The content calendar and creator tables are not in this database yet (database update 022 has not been applied). Nothing below can save until it is.</p>}
      {data && data.ready && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
          <p role="status" aria-live="polite" className="max-w-2xl text-meta text-silver">Drafts, approvals and records only. Nothing here posts to Instagram or TikTok, messages a creator, ships a gift or pays commission. {msg}</p>
          <div role="tablist" aria-label="Acquisition" className="flex flex-wrap gap-1">
            {TABS.map(([k, label]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`press inline-flex min-h-11 items-center rounded-full px-4 text-meta font-medium ${tab === k ? "bg-white text-black" : "text-silver hover:text-white"}`}>{label}</button>)}
          </div>
          {tab === "calendar" && <Calendar data={data} busy={busy} post={post} />}
          {tab === "carousel" && <CarouselStudio token={token} items={data.items} busy={busy} post={post} />}
          {tab === "publishing" && <Insights token={token} busy={busy} post={post} part="publishing" />}
          {tab === "profit" && <Insights token={token} busy={busy} post={post} part="profit" />}
          {tab === "creators" && <Creators rows={data.creators} contacts={data.contacts} busy={busy} post={post} />}
          {tab === "affiliates" && <Affiliates token={token} busy={busy} post={post} />}
          {tab === "gifting" && <Gifting token={token} busy={busy} post={post} />}
          {tab === "settings" && <SettingsPanel data={data} busy={busy} post={post} />}
        </div>
      )}
    </Async>
  );
}

function Calendar({ data, busy, post }: { data: Data; busy: boolean; post: Post }) {
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [exp, setExp] = useState<{ title: string; manifest: Record<string, unknown> } | null>(null);
  const weights = normaliseWeights(data.settings?.pillar_weights ?? DEFAULT_WEIGHTS);
  const target = data.settings?.weekly_target ?? 5;
  const want = allocatePillars(weights, target);
  const have = useMemo(() => { const m = new Map<Pillar, number>(); for (const i of data.items) if (!["published", "analysed"].includes(i.stage)) m.set(i.pillar, (m.get(i.pillar) ?? 0) + 1); return m; }, [data.items]);
  const ready = data.items.filter((i) => i.stage === "ready_for_review");
  return (
    <section aria-labelledby="ac-cal" className="grid gap-10">
      <div>
        <h2 id="ac-cal" className="t-sub">Content calendar</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Target: {target} posts a week. Balance is what you set under settings; a pillar with nothing ready shows as a gap rather than being filled with filler.</p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-fine text-ash">{PILLARS.map((p) => <li key={p}>{PILLAR_LABEL[p]}: {have.get(p) ?? 0} in the pipeline, {want[p]} wanted a week</li>)}</ul>
      </div>
      {ready.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy || picked.length === 0} className={btn("outline", "sm")} onClick={async () => { const r = await post({ op: "item.batch_approve", ids: picked }, "Batch approved."); if (r.ok) { setPicked([]); const sk = (r.data.skipped as { reason: string }[] | undefined) ?? []; if (sk.length) alert(`${sk.length} skipped: ${sk[0].reason}`); } }}>Approve {picked.length || ""} selected</button>
          <p className="text-fine text-ash">Batch approval skips anything flagged, blocked or religious. Those are approved one at a time.</p>
        </div>
      )}
      {exp && (
        <div role="dialog" aria-label="Export" className="border border-line p-4">
          <h3 className="t-sub">Export: {exp.title}</h3>
          <p className="mt-2 text-meta text-silver">{String(exp.manifest.status_note)}</p>
          {(exp.manifest.versions as Version[]).map((v) => (
            <div key={v.platform} className="mt-4"><p className="text-row text-white">{v.platform} ({v.ratio})</p><textarea readOnly value={v.caption} rows={5} className={`${field} mt-1 h-auto py-2`} aria-label={`${v.platform} caption`} />{v.warnings.map((w) => <p key={w} className="text-fine text-gold">{w}</p>)}</div>
          ))}
          <p className="mt-3 text-fine text-silver">{String(exp.manifest.disclosure)}</p>
          <p className="mt-1 text-fine text-ash">Files: {(exp.manifest.files as string[]).join(", ") || "none listed"}</p>
          <button type="button" className={`${btn("outline", "sm")} mt-4`} onClick={() => setExp(null)}>Close</button>
        </div>
      )}
      {STAGES.filter((s) => s !== "archived").map((s) => {
        const rows = data.items.filter((i) => i.stage === s);
        if (!rows.length) return null;
        return (
          <div key={s}>
            <h3 className="text-meta font-medium text-white">{STAGE_LABEL[s]} <span className="text-ash">({rows.length})</span></h3>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {rows.map((i) => (
                <li key={i.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 max-w-xl">
                      <p className="text-row text-white">{s === "ready_for_review" && <input type="checkbox" className="mr-2 align-middle" aria-label={`Select ${i.title}`} checked={picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((x) => x !== i.id))} />}{i.title}{i.religious ? <span className="ml-2 text-fine text-gold">religious</span> : null}</p>
                      <p className="text-fine text-ash">{PILLAR_LABEL[i.pillar]} · {i.platform} {i.format} · {i.publish_on ? dateShort(i.publish_on) : "no date"}{i.source === "agent" ? " · drafted by the Content Agent" : ""}{i.publish_state !== "none" ? ` · ${i.publish_state.replace("_", " ")}` : ""}</p>
                      {i.flags.map((f) => <p key={f} className="text-fine text-gold">Check: {f}</p>)}
                      {i.blockers.length > 0 && s === "ready_for_review" && <p className="text-fine text-silver">Before approval: {i.blockers.join(" ")}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={btn("outline", "sm")} onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id}>{open === i.id ? "Close" : "Open"}</button>
                      {["idea", "draft", "awaiting_assets", "in_production"].includes(s) && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => post({ op: "item.stage", id: i.id, to: "ready_for_review" }, "Sent for review.")}>Ready for review</button>}
                      {s === "ready_for_review" && <>
                        <button type="button" disabled={busy || i.blockers.length > 0} className={btn("primary", "sm")} onClick={() => post(i.religious ? { op: "item.religious_approve", id: i.id } : { op: "item.approve", id: i.id, acknowledge: true }, "Approved.")}>{i.religious ? "Approve (sources checked)" : "Approve"}</button>
                        <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => { const note = prompt("Why is it being sent back?"); if (note) post({ op: "item.reject", id: i.id, note }, "Sent back to draft."); }}>Send back</button>
                      </>}
                      {["approved", "scheduled"].includes(s) && <>
                        <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={async () => { const r = await post({ op: "item.export", id: i.id }, "Exported for manual posting. It is not published."); if (r.ok) setExp({ title: i.title, manifest: r.data.manifest as Record<string, unknown> }); }}>Export</button>
                        {i.publish_state !== "none" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => { const d = prompt("Date you posted it (YYYY-MM-DD)", new Date().toISOString().slice(0, 10)); if (d) post({ op: "item.manual_post", id: i.id, postedOn: d }, "Recorded as posted by hand."); }}>I posted it</button>}
                      </>}
                    </div>
                  </div>
                  {open === i.id && <Editor item={i} busy={busy} post={post} />}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {data.items.length === 0 && <Empty>No content yet. Add an idea below, or wait for the Content Agent&apos;s first weekly pack once it is switched on.</Empty>}
      <NewItem busy={busy} post={post} />
    </section>
  );
}

function Editor({ item, busy, post }: { item: Item; busy: boolean; post: Post }) {
  const [f, setF] = useState({ hook: item.hook ?? "", caption: item.caption ?? "", script: item.script ?? "", cta: item.cta ?? "", publish_on: item.publish_on ?? "" });
  const dirty = (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== (item[k as keyof Item] ?? ""));
  const [note, setNote] = useState(""); const [regen, setRegen] = useState("");
  const locked = ["approved", "scheduled", "published"].includes(item.stage);
  // One section, one small AI call. The new text is only put in the box: nothing is saved until you press Save changes.
  const regenerate = async (section: "hook" | "caption" | "script" | "cta") => {
    setRegen(`Writing a new ${section}…`);
    const r = await post({ op: "item.regenerate", id: item.id, section, note: note || undefined }, `New ${section} ready. Read it, then save.`);
    if (r.ok) { setF((x) => ({ ...x, [section]: String(r.data.text ?? "") })); setRegen(`New ${section} in the box (cost ${Number(r.data.costPence ?? 0)}p). ${Array.isArray(r.data.flags) && r.data.flags.length ? `Check: ${(r.data.flags as string[]).join(" ")}` : "Nothing flagged."}`); }
    else setRegen("");
  };
  return (
    <div className="mt-4 grid max-w-3xl gap-4 border-l border-line pl-4">
      <p className="text-fine text-ash">Version {item.version}. Editing an approved item sends it back for review; every version is kept.</p>
      <Field label="What to change when you regenerate (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} className={field} maxLength={300} placeholder="For example: calmer, shorter, mention the fabric" /></Field>
      <Field label="Hook"><input value={f.hook} onChange={(e) => setF({ ...f, hook: e.target.value })} className={field} maxLength={200} /></Field>
      <div className="-mt-2 flex flex-wrap gap-2">{(["hook", "caption", "script", "cta"] as const).map((k) => <button key={k} type="button" disabled={busy || locked} className={btn("outline", "sm")} onClick={() => regenerate(k)}>Regenerate {k === "cta" ? "call to action" : k}</button>)}</div>
      {regen && <p role="status" aria-live="polite" className="text-fine text-ash">{regen}</p>}
      <Field label="Script"><textarea value={f.script} onChange={(e) => setF({ ...f, script: e.target.value })} rows={5} className={`${field} h-auto py-2`} maxLength={4000} /></Field>
      <Field label="Caption"><textarea value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} rows={4} className={`${field} h-auto py-2`} maxLength={2200} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Call to action"><input value={f.cta} onChange={(e) => setF({ ...f, cta: e.target.value })} className={field} maxLength={120} /></Field>
        <Field label="Planned date"><input type="date" value={f.publish_on} onChange={(e) => setF({ ...f, publish_on: e.target.value })} className={field} /></Field>
      </div>
      <div><button type="button" disabled={busy || !dirty} className={btn("primary", "sm")} onClick={() => post({ op: "item.edit", id: item.id, fields: { hook: f.hook, script: f.script, caption: f.caption, cta: f.cta, publish_on: f.publish_on || null } }, "Saved as a new version.")}>Save changes</button></div>
      {item.versions.map((v) => <div key={v.platform}><p className="text-meta text-white">{v.platform} version</p>{v.warnings.map((w) => <p key={w} className="text-fine text-gold">{w}</p>)}</div>)}
    </div>
  );
}

function NewItem({ busy, post }: { busy: boolean; post: Post }) {
  const [f, setF] = useState({ title: "", pillar: "product_education", platform: "instagram", format: "reel", hook: "" });
  return (
    <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = await post({ op: "item.create", fields: { ...f, hook: f.hook || undefined } }, "Idea added."); if (r.ok) setF({ ...f, title: "", hook: "" }); }}>
      <h3 className="t-sub sm:col-span-2">Add an idea</h3>
      <Field label="Title"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} maxLength={160} /></Field>
      <Field label="Pillar"><select value={f.pillar} onChange={(e) => setF({ ...f, pillar: e.target.value })} className={field}>{PILLARS.map((p) => <option key={p} value={p}>{PILLAR_LABEL[p]}</option>)}</select></Field>
      <Field label="Platform"><select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} className={field}><option value="instagram">Instagram</option><option value="tiktok">TikTok</option><option value="both">Both</option></select></Field>
      <Field label="Format"><select value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} className={field}>{["reel", "carousel", "story", "photo", "video"].map((x) => <option key={x}>{x}</option>)}</select></Field>
      <div className="sm:col-span-2"><Field label="Hook (optional)"><input value={f.hook} onChange={(e) => setF({ ...f, hook: e.target.value })} className={field} maxLength={200} /></Field></div>
      <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Add idea</button></div>
    </form>
  );
}

function SettingsPanel({ data, busy, post }: { data: Data; busy: boolean; post: Post }) {
  const s = data.settings;
  const [w, setW] = useState<Record<Pillar, number>>(normaliseWeights(s?.pillar_weights ?? DEFAULT_WEIGHTS));
  const [target, setTarget] = useState(s?.weekly_target ?? 5);
  const [r, setR] = useState({ start: s?.ramadan_start ?? "", eid: s?.eid_al_fitr ?? "", confirmed: s?.dates_confirmed ?? false, note: s?.dates_note ?? "" });
  const cal = ramadanCalendar(r.start || null, r.eid || null, r.confirmed);
  return (
    <section aria-labelledby="ac-set" className="grid gap-10">
      <div>
        <h2 id="ac-set" className="t-sub">Content balance</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Weights are shares, normalised to 100. Change them as you learn what works.</p>
        <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
          {PILLARS.map((p) => <Field key={p} label={PILLAR_LABEL[p]}><input type="number" min={0} max={100} value={w[p]} onChange={(e) => setW({ ...w, [p]: Number(e.target.value) })} className={field} /></Field>)}
          <Field label="Posts a week"><input type="number" min={1} max={14} value={target} onChange={(e) => setTarget(Number(e.target.value))} className={field} /></Field>
        </div>
        <button type="button" disabled={busy} className={`${btn("primary", "sm")} mt-4`} onClick={() => post({ op: "settings.weights", weights: w, weeklyTarget: target }, "Balance saved.")}>Save balance</button>
      </div>
      <div>
        <h2 className="t-sub">Ramadan dates</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">{cal.caveat}</p>
        <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
          <Field label="Ramadan starts"><input type="date" value={r.start} onChange={(e) => setR({ ...r, start: e.target.value })} className={field} /></Field>
          <Field label="Eid al-Fitr"><input type="date" value={r.eid} onChange={(e) => setR({ ...r, eid: e.target.value })} className={field} /></Field>
          <label className="flex items-center gap-2 text-meta text-silver"><input type="checkbox" checked={r.confirmed} onChange={(e) => setR({ ...r, confirmed: e.target.checked })} />Confirmed after the moon sighting</label>
          <Field label="Note"><input value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} className={field} maxLength={400} /></Field>
        </div>
        <button type="button" disabled={busy} className={`${btn("primary", "sm")} mt-4`} onClick={() => post({ op: "settings.ramadan", start: r.start || null, eid: r.eid || null, confirmed: r.confirmed, note: r.note || null }, "Dates saved.")}>Save dates</button>
        <ul className="mt-6 max-w-2xl divide-y divide-line border-y border-line">
          {cal.tasks.map((t) => <li key={t.due_on + t.title} className="py-3"><p className="text-row text-white">{t.title}</p><p className="text-fine text-ash">{dateShort(t.due_on)} · {t.phase}{t.needs.length ? ` · needs ${t.needs.join(", ").replaceAll("_", " ")}` : ""}</p><p className="text-fine text-silver">{t.note}</p></li>)}
        </ul>
      </div>
      <div>
        <h2 className="t-sub">Platform connections</h2>
        <ul className="mt-2 text-meta text-silver">{data.connections.map((c) => <li key={c.platform}>{c.platform}: {c.status.replaceAll("_", " ")}</li>)}</ul>
        <p className="mt-2 max-w-2xl text-fine text-ash">Neither account is connected, so content is exported and posted by hand. An item only shows as scheduled or published once a platform confirms it or you record that you posted it.</p>
      </div>
    </section>
  );
}
