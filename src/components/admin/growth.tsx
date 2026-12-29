"use client";

import { useState } from "react";
import Link from "next/link";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Table, Td, field } from "./ui";
import { CHANNELS, CREATOR_STATUS, PLATFORMS, planAgenda } from "@/lib/growth";

type Creator = { id: string; code: string; name: string; platform: string; handle: string | null; status: string; commission_bps: number | null };
type Task = { id: string; due_on: string; channel: string; title: string; notes: string | null; status: string };
type Perf = { code: string; orders: number; revenuePence: number; commissionPence: number | null };
type Data = { ready: boolean; creators: Creator[]; plan: Task[]; performance: Perf[] };

export function GrowthApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <GrowthScreen token={token} />}</AdminScreen>;
}

export function GrowthScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/growth");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const post = async (body: unknown, ok: string) => {
    setBusy(true); setMsg("");
    const r = await adminFetch(token, "/api/admin/growth", { method: "POST", body });
    setBusy(false); setMsg(r.ok ? ok : r.data.error ?? "Could not save.");
    if (r.ok) reload();
    return r.ok;
  };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && !data.ready && <p role="status" className="max-w-2xl text-row text-white">The creator and content-plan tables are not set up in this database yet. Ask Claude to apply the latest database update, then reload.</p>}
      {data && data.ready && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
          <p role="status" className="max-w-2xl text-meta text-silver">This screen only keeps records. It does not message anyone, post anything or pay anyone. Any outreach is drafted for you to approve first. {msg}</p>
          <p className="max-w-2xl text-meta text-silver">Content calendar, creator research, affiliates and gifting are on the <Link href="/admin/acquisition" className="underline">customer acquisition</Link> screen.</p>
          <Plan tasks={data.plan} busy={busy} post={post} />
          <Creators rows={data.creators} perf={data.performance} busy={busy} post={post} />
        </div>
      )}
    </Async>
  );
}

type Post = (body: unknown, ok: string) => Promise<boolean>;

function Plan({ tasks, busy, post }: { tasks: Task[]; busy: boolean; post: Post }) {
  const [f, setF] = useState({ dueOn: "", channel: "ops", title: "" });
  const agenda = planAgenda(tasks, new Date().toISOString().slice(0, 10));
  return (
    <section aria-labelledby="gr-plan">
      <h2 id="gr-plan" className="t-sub">Plan to Ramadan</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Ramadan is expected to begin on 8 February 2027 and Eid al-Fitr on 9 or 10 March. The moon sighting decides, so confirm the week before.</p>
      <div className="mt-6">
        {agenda.length === 0 ? <Empty>Nothing left to do.</Empty> : (
          <ul className="divide-y divide-line border-y border-line">
            {agenda.map((t) => (
              <li key={t.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                <div className="min-w-0 max-w-xl"><p className="text-row text-white">{t.title}</p><p className={`text-fine ${t.overdue ? "text-gold" : "text-ash"}`}>{dateShort(t.due_on)} · {t.channel}{t.overdue ? " · overdue" : ""}</p>{t.notes && <p className="mt-1 text-fine text-silver">{t.notes}</p>}</div>
                <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => post({ op: "plan.status", id: t.id, status: "done" }, "Marked done.")} aria-label={`Mark done: ${t.title}`}>Done</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form className="mt-8 grid max-w-2xl gap-4 sm:grid-cols-[10rem_9rem_minmax(0,1fr)_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); if (await post({ op: "plan.add", ...f }, "Task added.")) setF({ ...f, title: "" }); }}>
        <Field label="Due"><input type="date" required value={f.dueOn} onChange={(e) => setF({ ...f, dueOn: e.target.value })} className={field} /></Field>
        <Field label="Channel"><select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} className={field}>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Task"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} /></Field>
        <button type="submit" disabled={busy} className={btn("primary", "sm")}>Add task</button>
      </form>
    </section>
  );
}

function Creators({ rows, perf, busy, post }: { rows: Creator[]; perf: Perf[]; busy: boolean; post: Post }) {
  const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
  const perfFor = (code: string) => perf.find((p) => p.code === code);
  const [f, setF] = useState({ code: "", name: "", platform: "instagram", handle: "", commissionPct: "" });
  return (
    <section aria-labelledby="gr-creators">
      <h2 id="gr-creators" className="t-sub">Creators and affiliates</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Share a link ending in ?ref=their code. Orders are credited only once a creator is marked Agreed or Active, after refunds. Commission is a figure to pay by hand under your written agreement; nothing is paid automatically. Anything a creator promotes with a commission link must be labelled as an advertisement. Agree gifts and commission in writing first.</p>
      <div className="mt-6">
        {rows.length === 0 ? <Empty>No creators yet.</Empty> : (
          <Table head={["Creator", "Link code", "Orders", "Revenue", "Commission due", "Status"]} caption="Creators">
            {rows.map((c) => (
              <tr key={c.id}>
                <Td className="text-white">{c.name}{c.handle ? <span className="block text-fine text-ash">{c.handle}</span> : null}</Td>
                <Td className="tabular">{c.code}<span className="block text-fine text-ash">/?ref={c.code}</span></Td><Td className="tabular">{perfFor(c.code)?.orders ?? 0}</Td><Td className="tabular">{gbp(perfFor(c.code)?.revenuePence ?? 0)}</Td><Td className="tabular">{c.commission_bps == null ? "Rate not agreed" : `${gbp(perfFor(c.code)?.commissionPence ?? 0)} at ${c.commission_bps / 100}%`}</Td>
                <Td><select aria-label={`Status for ${c.name}`} value={c.status} disabled={busy} onChange={(e) => post({ op: "creator.status", id: c.id, status: e.target.value }, "Status saved.")} className={`${field} h-10`}>{CREATOR_STATUS.map((s) => <option key={s}>{s}</option>)}</select></Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      <form className="mt-8 grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await post({ op: "creator.add", ...f }, "Creator added.")) setF({ code: "", name: "", platform: "instagram", handle: "", commissionPct: "" }); }}>
        <Field label="Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} /></Field>
        <Field label="Code" hint="Lower case, e.g. amina_k"><input required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} className={field} /></Field>
        <Field label="Platform"><select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} className={field}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Handle"><input value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value })} className={field} /></Field>
        <Field label="Commission (%)" hint="Leave empty until agreed"><input inputMode="decimal" value={f.commissionPct} onChange={(e) => setF({ ...f, commissionPct: e.target.value })} className={field} /></Field>
        <div className="flex items-end"><button type="submit" disabled={busy} className={btn("primary", "sm")}>Add creator</button></div>
      </form>
    </section>
  );
}
