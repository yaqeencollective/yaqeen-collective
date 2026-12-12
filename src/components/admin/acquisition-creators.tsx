"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { Empty, dateShort } from "./admin-frame";
import { Field, field } from "./ui";
import { CHANNELS, CREATOR_STAGES, KINDS, OUTREACH_MODELS, PLATFORMS, STAGE_LABEL } from "@/lib/acquisition/creators";
import type { Post } from "./acquisition";

type Source = { url: string; note: string; retrieved_on: string };
type Draft = { channel: string; model: string; subject: string | null; body: string };
export type CreatorRow = {
  id: string; code: string; name: string; platform: string; handle: string | null; stage: string; kind: string | null; profile_url: string | null; business_contact: string | null;
  contact_channel: string | null; relationship: string; proposed_collaboration: string | null; suggested_product: string | null; opportunity: string | null; evidence: Source[];
  unavailable: string[]; researched_on: string | null; follow_up_on: string | null; outreach_draft: Draft | null; outreach_approved_at: string | null; notes: string | null;
};
export type ContactRow = { id: string; creator_id: string; direction: string; channel: string; summary: string; occurred_on: string };

const label = (s: string) => s.replaceAll("_", " ");

export function Creators({ rows, contacts, busy, post }: { rows: CreatorRow[]; contacts: ContactRow[]; busy: boolean; post: Post }) {
  const [open, setOpen] = useState<string | null>(null);
  const [stage, setStage] = useState("all");
  const shown = rows.filter((r) => stage === "all" || r.stage === stage);
  return (
    <section aria-labelledby="ac-cr" className="grid gap-10">
      <div>
        <h2 id="ac-cr" className="t-sub">Creators and partners</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Every prospect needs at least two public sources. Follower counts, engagement and audience details are never guessed: they show as unavailable unless you add them yourself. Outreach is drafted here and sent by you; nothing is sent from this screen.</p>
        <Discover busy={busy} post={post} />
        <label className="mt-4 flex items-center gap-2 text-meta text-silver">Stage<select value={stage} onChange={(e) => setStage(e.target.value)} className={`${field} h-10 max-w-60`}><option value="all">All ({rows.length})</option>{CREATOR_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]} ({rows.filter((r) => r.stage === s).length})</option>)}</select></label>
      </div>
      {shown.length === 0 ? <Empty>No prospects yet.</Empty> : (
        <ul className="divide-y divide-line border-y border-line">
          {shown.map((c) => (
            <li key={c.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-xl">
                  <p className="text-row text-white">{c.name}{c.handle ? <span className="ml-2 text-fine text-ash">{c.handle}</span> : null}</p>
                  <p className="text-fine text-ash">{c.kind ? label(c.kind) : "type not set"} · {c.platform} · {c.evidence.length} sources · researched {c.researched_on ? dateShort(c.researched_on) : "never"}{c.relationship === "founder_provided" ? " · your own relationship" : ""}</p>
                  {c.opportunity && <p className="mt-1 text-fine text-silver">{c.opportunity}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label={`Stage for ${c.name}`} value={c.stage} disabled={busy} onChange={(e) => post({ op: "creator.stage", id: c.id, to: e.target.value }, "Stage saved.")} className={`${field} h-10 w-auto`}>{CREATOR_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
                  <button type="button" className={btn("outline", "sm")} aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? "Close" : "Open"}</button>
                </div>
              </div>
              {open === c.id && <Detail c={c} log={contacts.filter((x) => x.creator_id === c.id)} busy={busy} post={post} />}
            </li>
          ))}
        </ul>
      )}
      <AddProspect busy={busy} post={post} />
    </section>
  );
}

function Detail({ c, log, busy, post }: { c: CreatorRow; log: ContactRow[]; busy: boolean; post: Post }) {
  const [d, setD] = useState<Draft>(c.outreach_draft ?? { channel: "email", model: "gifting", subject: "", body: "" });
  const [n, setN] = useState({ direction: "outbound", channel: "email", summary: "", occurredOn: new Date().toISOString().slice(0, 10) });
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 grid max-w-3xl gap-6 border-l border-line pl-4">
      <div>
        <h3 className="text-meta font-medium text-white">Evidence</h3>
        <ul className="mt-1 grid gap-1 text-fine text-silver">{c.evidence.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.url}</a> · {s.note} · seen {dateShort(s.retrieved_on)}</li>)}</ul>
        <p className="mt-2 text-fine text-ash">Not available: {c.unavailable.map(label).join(", ") || "nothing"}.{c.business_contact ? ` Business contact (${c.contact_channel}): ${c.business_contact}` : ""}</p>
        {c.proposed_collaboration && <p className="mt-1 text-fine text-silver">Proposed: {c.proposed_collaboration}{c.suggested_product ? ` · suggested product: ${c.suggested_product}` : ""}</p>}
      </div>
      <div>
        <h3 className="text-meta font-medium text-white">Outreach draft</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label="Channel"><select value={d.channel} onChange={(e) => setD({ ...d, channel: e.target.value })} className={field}>{CHANNELS.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></Field>
          <Field label="Arrangement"><select value={d.model} onChange={(e) => setD({ ...d, model: e.target.value })} className={field}>{OUTREACH_MODELS.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></Field>
          {d.channel === "email" && <div className="sm:col-span-2"><Field label="Subject"><input value={d.subject ?? ""} onChange={(e) => setD({ ...d, subject: e.target.value })} className={field} maxLength={120} /></Field></div>}
          <div className="sm:col-span-2"><Field label="Message" hint="Personal, short, no strings attached, replies to support@yaqeencollective.com, easy to say no."><textarea value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} rows={8} maxLength={2000} className={`${field} h-auto py-2`} /></Field></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} className={btn("primary", "sm")} onClick={() => post({ op: "creator.draft", id: c.id, draft: d }, "Draft checked and saved.")}>Check and save draft</button>
          {c.outreach_draft && !c.outreach_approved_at && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => post({ op: "creator.approve_outreach", id: c.id }, "Approved. It has not been sent: send it yourself, then log it below.")}>Approve this draft</button>}
          {c.outreach_approved_at && <button type="button" className={btn("outline", "sm")} onClick={async () => { await navigator.clipboard?.writeText(`${d.subject ? d.subject + "\n\n" : ""}${d.body}`); setCopied(true); }}>{copied ? "Copied" : "Copy to send myself"}</button>}
        </div>
        {c.outreach_approved_at && <p className="mt-2 text-fine text-ash">Approved {dateShort(c.outreach_approved_at)}. Send it from support@yaqeencollective.com yourself, then log it.</p>}
      </div>
      <div>
        <h3 className="text-meta font-medium text-white">Contact history</h3>
        {log.length === 0 ? <p className="text-fine text-ash">Nothing logged.</p> : <ul className="mt-1 grid gap-1 text-fine text-silver">{log.map((l) => <li key={l.id}>{dateShort(l.occurred_on)} · {l.direction} · {label(l.channel)} · {l.summary}</li>)}</ul>}
        <form className="mt-3 grid gap-3 sm:grid-cols-[8rem_9rem_minmax(0,1fr)_9rem_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); const r = await post({ op: "creator.contact", id: c.id, ...n }, "Logged."); if (r.ok) setN({ ...n, summary: "" }); }}>
          <Field label="Direction"><select value={n.direction} onChange={(e) => setN({ ...n, direction: e.target.value })} className={field}><option>outbound</option><option>inbound</option><option>note</option></select></Field>
          <Field label="Channel"><select value={n.channel} onChange={(e) => setN({ ...n, channel: e.target.value })} className={field}>{CHANNELS.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></Field>
          <Field label="What happened"><input required value={n.summary} onChange={(e) => setN({ ...n, summary: e.target.value })} className={field} maxLength={1000} /></Field>
          <Field label="Date"><input type="date" required value={n.occurredOn} onChange={(e) => setN({ ...n, occurredOn: e.target.value })} className={field} /></Field>
          <button type="submit" disabled={busy} className={btn("outline", "sm")}>Log</button>
        </form>
      </div>
      <FollowUp c={c} busy={busy} post={post} />
    </div>
  );
}

function FollowUp({ c, busy, post }: { c: CreatorRow; busy: boolean; post: Post }) {
  const [day, setDay] = useState(c.follow_up_on ?? ""); const [notes, setNotes] = useState(c.notes ?? "");
  return (
    <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
      <Field label="Follow up on"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={field} /></Field>
      <Field label="Notes"><input value={notes} onChange={(e) => setNotes(e.target.value)} className={field} maxLength={1000} /></Field>
      <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => post({ op: "creator.edit", id: c.id, fields: { follow_up_on: day || null, notes: notes || null } }, "Saved.")}>Save</button>
    </div>
  );
}

function AddProspect({ busy, post }: { busy: boolean; post: Post }) {
  const blank = { name: "", kind: "lifestyle_creator", platform: "instagram", handle: "", profile_url: "", s1u: "", s1n: "", s2u: "", s2n: "", contact: "", contactChannel: "email", proposed: "", opportunity: "", reason: "", product: "", relationship: "cold" };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      const prospect = {
        name: f.name, kind: f.kind, platform: f.platform, handle: f.handle || null, profile_url: f.profile_url, proposed_collaboration: f.proposed, opportunity: f.opportunity, reason: f.reason,
        suggested_product: f.product || null, relationship: f.relationship, researched_on: today,
        business_contact: f.contact || null, contact_channel: f.contact ? f.contactChannel : null,
        evidence: [{ url: f.s1u, note: f.s1n, retrieved_on: today }, { url: f.s2u, note: f.s2n, retrieved_on: today }],
      };
      const r = await post({ op: "creator.add", prospect }, "Prospect added."); if (r.ok) setF(blank);
    }}>
      <h3 className="t-sub sm:col-span-2">Add a prospect</h3>
      <p className="text-fine text-ash sm:col-span-2">Only record what you can show. Two public sources are required; a contact is kept only if a source note says where it was published.</p>
      <Field label="Name"><input required value={f.name} onChange={set("name")} className={field} /></Field>
      <Field label="Type"><select value={f.kind} onChange={set("kind")} className={field}>{KINDS.map((k) => <option key={k} value={k}>{label(k)}</option>)}</select></Field>
      <Field label="Platform"><select value={f.platform} onChange={set("platform")} className={field}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Handle"><input value={f.handle} onChange={set("handle")} className={field} /></Field>
      <div className="sm:col-span-2"><Field label="Public profile link (https)"><input required type="url" value={f.profile_url} onChange={set("profile_url")} className={field} /></Field></div>
      <Field label="Source 1 link"><input required type="url" value={f.s1u} onChange={set("s1u")} className={field} /></Field>
      <Field label="What it shows"><input required value={f.s1n} onChange={set("s1n")} className={field} maxLength={300} /></Field>
      <Field label="Source 2 link"><input required type="url" value={f.s2u} onChange={set("s2u")} className={field} /></Field>
      <Field label="What it shows"><input required value={f.s2n} onChange={set("s2n")} className={field} maxLength={300} /></Field>
      <Field label="Published business contact (optional)"><input value={f.contact} onChange={set("contact")} className={field} /></Field>
      <Field label="Contact channel"><select value={f.contactChannel} onChange={set("contactChannel")} className={field}>{CHANNELS.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></Field>
      <div className="sm:col-span-2"><Field label="Why this person"><textarea required minLength={20} value={f.reason} onChange={set("reason")} rows={2} className={`${field} h-auto py-2`} maxLength={600} /></Field></div>
      <div className="sm:col-span-2"><Field label="Opportunity"><input required minLength={10} value={f.opportunity} onChange={set("opportunity")} className={field} maxLength={500} /></Field></div>
      <div className="sm:col-span-2"><Field label="Proposed collaboration"><input required minLength={10} value={f.proposed} onChange={set("proposed")} className={field} maxLength={500} /></Field></div>
      <Field label="Suggested product"><input value={f.product} onChange={set("product")} className={field} /></Field>
      <Field label="Relationship"><select value={f.relationship} onChange={set("relationship")} className={field}><option value="cold">New contact</option><option value="founder_provided">Your own relationship</option></select></Field>
      <div><button type="submit" disabled={busy} className={btn("primary", "sm")}>Add prospect</button></div>
    </form>
  );
}

function Discover({ busy, post }: { busy: boolean; post: Post }) {
  const [text, setText] = useState("");
  const seeds = text.split(/\s+/).map((x) => x.trim()).filter(Boolean);
  return (
    <form className="mt-4 grid max-w-2xl gap-3 border-y border-line py-4" onSubmit={async (e) => { e.preventDefault(); if (seeds.length) await post({ op: "creator.discover", seeds }, "Discovery run finished. New prospects are listed below as Discovered, with their sources."); }}>
      <Field label="Find prospects from public pages" hint="Paste up to six public https links (a directory, a list, an about or podcast page), one per line. The agent reads only those pages, respects robots.txt, never reads Instagram or TikTok, and saves only people it can back with two pages and exact quotes. It contacts nobody. Uses a small amount of the Creator agent's AI budget and needs the agent to be active.">
        <textarea className={`${field} h-24 py-2`} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://example.com/list-of-islamic-podcasts" />
      </Field>
      <div><button type="submit" disabled={busy || seeds.length === 0 || seeds.length > 6} className={btn("outline", "sm")}>Find prospects</button></div>
    </form>
  );
}
