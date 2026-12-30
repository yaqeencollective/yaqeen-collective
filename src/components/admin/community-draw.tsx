"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, field } from "./ui";

type Entry = { id: string; reference: string; ig_handle: string | null; email_key: string | null; draw_status: "pending" | "confirmed" | "missing_info" | "duplicate"; duplicate_of: string | null; community_match: boolean; whatsapp_verified: boolean; whatsapp_note: string | null; note: string | null; entered_at: string };
type Draw = { id: number; prize_key: string; winner_entry_id: string; eligible_count: number; drawn_at: string; notified_at: string | null; fulfilment: string };
type Data = {
  exists: boolean; template?: { prizes: { key: string; label: string }[] };
  giveaway?: { id: string; key: string; name: string; status: string; prize_confirmed: boolean; approved_at: string | null };
  entries?: Entry[]; draws?: Draw[]; followerCounts?: { id: number; followers: number; as_at: string; note: string | null }[];
  close?: { closesAt: string; state: string; summary: string; open: boolean; reached: boolean } | null;
  counts?: { total: number; pending: number; confirmed: number; missing_info: number; duplicate: number };
};
const LABEL: Record<string, string> = { pending: "Pending", confirmed: "Confirmed", missing_info: "Missing information", duplicate: "Duplicate" };
const TONE: Record<string, string> = { pending: "text-silver", confirmed: "text-white", missing_info: "text-gold", duplicate: "text-ash" };
const dt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }) : "–");
const PRIZE: Record<string, string> = { shemagh: "Shemagh", kufi: "Kufi" };

/** Community Draw: record entries by hand, match them to the email community, verify the WhatsApp follow by eye, confirm, then draw the shemagh and kufi winners. Mobile first: entries are stacked cards, every control is at least 44px tall. */
export function CommunityDraw({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/community-draw");
  const [msg, setMsg] = useState(""); const [handle, setHandle] = useState(""); const [email, setEmail] = useState(""); const [filter, setFilter] = useState("all");
  const [fol, setFol] = useState(""); const [folAt, setFolAt] = useState(""); const [edit, setEdit] = useState<string | null>(null); const [eh, setEh] = useState(""); const [ee, setEe] = useState("");
  const post = async (body: Record<string, unknown>, ok: string) => {
    setMsg("Working…"); const r = await adminFetch<{ blockers?: string[]; status?: string; duplicateOf?: string; communityMatch?: boolean; ok?: boolean }>(token, "/api/admin/community-draw", { method: "POST", body });
    const blockers = r.data.blockers?.join(" "); setMsg(r.ok && r.data.ok !== false ? ok : blockers ? `Not done: ${blockers}` : r.data.error ?? "Could not save."); if (r.ok) reload(); return r;
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); const r = await post({ action: "entry_add", handle, email }, "Entry recorded."); if (!r.ok) return;
    setHandle(""); setEmail(""); const d = r.data; setMsg(d.status === "duplicate" ? `Duplicate of ${d.duplicateOf}. Recorded as a duplicate, not counted.` : d.status === "missing_info" ? "Recorded as missing information. Add the rest from the entry." : d.communityMatch ? "Recorded. Email matches the community list. Now verify the WhatsApp follow." : "Recorded. This email is not on the community list yet.");
  };
  const g = data?.giveaway; const list = (data?.entries ?? []).filter((x) => filter === "all" || x.draw_status === filter);
  const winners = (data?.draws ?? []).map((d) => ({ d, e: data?.entries?.find((x) => x.id === d.winner_entry_id) }));
  return (
    <section aria-label="Community Draw"><h2 className="t-sub">Community Draw</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Two winners: a shemagh and a kufi. Entries come by Instagram message and are recorded here by hand. Everything on this screen is private and admin-only. WhatsApp screenshots are checked by eye and never stored: you record only that you checked.</p>
      <p role="status" className="mt-3 min-h-6 text-meta text-white">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && !data.exists && <button type="button" className={btn("primary", "md")} onClick={() => post({ action: "create" }, "Community Draw created as a draft.")}>Create the Community Draw</button>}
        {data?.exists && g && (
          <div className="grid gap-10">
            <div className="grid grid-cols-2 gap-6 md:grid-cols-5">
              <Stat label="Entries" value={data.counts?.total ?? 0} /><Stat label="Confirmed" value={data.counts?.confirmed ?? 0} sub="Eligible for the draw" /><Stat label="Pending" value={data.counts?.pending ?? 0} />
              <Stat label="Missing information" value={data.counts?.missing_info ?? 0} tone={data.counts?.missing_info ? "warn" : undefined} /><Stat label="Duplicates" value={data.counts?.duplicate ?? 0} sub="Not counted" />
            </div>

            <div className="grid gap-4 border-t border-line pt-6">
              <h3 className="text-ui font-medium text-white">Closing date</h3>
              <p className="max-w-2xl text-meta text-silver">{data.close?.summary}</p>
              <form className="grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); const r = await post({ action: "followers_record", followers: Number(fol), asAt: folAt ? new Date(folAt).toISOString() : undefined }, "Follower count recorded."); if (r.ok) { setFol(""); setFolAt(""); } }}>
                <Field label="Channel followers now"><input inputMode="numeric" className={field} value={fol} onChange={(e) => setFol(e.target.value)} placeholder="e.g. 87" /></Field>
                <Field label="True at (optional)" hint="Leave empty for now"><input type="datetime-local" className={field} value={folAt} onChange={(e) => setFolAt(e.target.value)} /></Field>
                <button type="submit" className={btn("primary", "md")} disabled={!fol.trim()}>Record</button>
              </form>
              {!!data.followerCounts?.length && <p className="text-fine text-ash">Latest: {data.followerCounts[0].followers} followers, true at {dt(data.followerCounts[0].as_at)}. {data.followerCounts.length > 1 ? `${data.followerCounts.length} counts recorded.` : ""}</p>}
            </div>

            <div className="grid gap-3 border-t border-line pt-6">
              <h3 className="text-ui font-medium text-white">Status: {g.status}</h3>
              <div className="flex flex-wrap gap-3">
                {g.status === "draft" && <>
                  <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "prize_confirm", confirmed: !g.prize_confirmed }, g.prize_confirmed ? "Prizes unconfirmed." : "Prizes confirmed.")}>{g.prize_confirmed ? "Both prizes confirmed (tap to undo)" : "Confirm both prizes are available"}</button>
                  <button type="button" className={btn("primary", "md")} onClick={() => window.confirm("Approve the Community Draw with these terms and the conditional closing date?") && post({ action: "approve" }, "Approved.")}>Approve the draw</button></>}
              </div>
              {g.status === "draft" && <p className="text-fine text-ash">Approval needs both prizes confirmed and the terms free of placeholders. Entries can be recorded before approval.</p>}
            </div>

            {(g.status === "draft" || g.status === "approved") && (
              <form className="grid max-w-xl gap-3 border-t border-line pt-6" onSubmit={add}>
                <h3 className="text-ui font-medium text-white">Add an entry</h3>
                <Field label="Instagram username"><input className={field} value={handle} onChange={(e) => setHandle(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="@username" /></Field>
                <Field label="Email address"><input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} autoCapitalize="none" placeholder="name@example.com" /></Field>
                <div><button type="submit" className={btn("primary", "md")} disabled={!handle.trim() && !email.trim()}>Record entry</button></div>
                <p className="text-fine text-ash">One person, one entry. A repeat of an email or username (ignoring capitals, dots and +tags) is recorded as a duplicate and not counted.</p>
              </form>
            )}

            <div className="border-t border-line pt-6">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter entries">
                {["all", "pending", "missing_info", "confirmed", "duplicate"].map((k) => <button key={k} type="button" onClick={() => setFilter(k)} className={`press min-h-11 rounded-full border px-4 text-meta ${filter === k ? "border-white text-white" : "border-line text-silver"}`}>{k === "all" ? "All" : LABEL[k]}</button>)}
              </div>
              <ul className="mt-4 grid gap-3">
                {list.length === 0 && <li className="text-meta text-silver">No entries here.</li>}
                {list.map((x) => (
                  <li key={x.id} className="border border-line p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-ui text-white">{x.ig_handle ? `@${x.ig_handle}` : "No username"}</p><p className={`text-meta ${TONE[x.draw_status]}`}>{LABEL[x.draw_status]}</p></div>
                    <p className="mt-1 break-all text-meta text-silver">{x.email_key ?? "No email"} · {x.reference}</p>
                    <p className="mt-2 text-fine text-ash">{x.draw_status === "duplicate" ? `Duplicate of ${x.duplicate_of}. Not counted.` : <>Community list: {x.email_key ? (x.community_match ? "matched" : "not matched") : "needs email"} · WhatsApp follow: {x.whatsapp_verified ? "verified" : "not verified"}</>}</p>
                    {x.whatsapp_note && <p className="mt-1 text-fine text-ash">Note: {x.whatsapp_note}</p>}
                    {x.draw_status !== "duplicate" && g.status !== "drawn" && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "entry_whatsapp", id: x.id, verified: !x.whatsapp_verified, note: x.whatsapp_note ?? "Screenshot checked" }, x.whatsapp_verified ? "WhatsApp verification removed." : "WhatsApp follow verified.")}>{x.whatsapp_verified ? "Undo WhatsApp check" : "I checked the WhatsApp screenshot"}</button>
                        {x.email_key && !x.community_match && <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "entry_recheck", id: x.id }, "Checked against the community list.")}>Re-check community match</button>}
                        {x.draw_status === "confirmed" ? <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "entry_unconfirm", id: x.id }, "Moved back to pending.")}>Unconfirm</button> : <button type="button" className={btn("primary", "md")} onClick={() => post({ action: "entry_confirm", id: x.id }, "Entry confirmed.")}>Confirm entry</button>}
                        <button type="button" className={btn("outline", "md")} onClick={() => { setEdit(edit === x.id ? null : x.id); setEh(x.ig_handle ?? ""); setEe(x.email_key ?? ""); }}>{x.draw_status === "missing_info" ? "Add missing information" : "Edit"}</button>
                      </div>)}
                    {edit === x.id && (
                      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = await post({ action: "entry_update", id: x.id, handle: eh, email: ee }, "Entry updated."); if (r.ok) setEdit(null); }}>
                        <Field label="Instagram username"><input className={field} value={eh} onChange={(e) => setEh(e.target.value)} autoCapitalize="none" /></Field>
                        <Field label="Email address"><input type="email" className={field} value={ee} onChange={(e) => setEe(e.target.value)} autoCapitalize="none" /></Field>
                        <div className="flex gap-2 sm:col-span-2"><button type="submit" className={btn("primary", "md")}>Save</button><button type="button" className={btn("outline", "md")} onClick={() => setEdit(null)}>Cancel</button></div>
                      </form>)}
                  </li>))}
              </ul>
            </div>

            <div className="grid gap-4 border-t border-line pt-6">
              <h3 className="text-ui font-medium text-white">The draw</h3>
              {winners.length === 0 ? (
                <>
                  <p className="max-w-2xl text-meta text-silver">After entries close, two different confirmed entrants are chosen at random: the first draw is the shemagh winner, the second the kufi winner. It can be done once and cannot be redone.</p>
                  <div><button type="button" className={btn("primary", "md")} disabled={g.status !== "approved" || data.close?.open !== false || data.close?.state === "awaiting_count" || (data.counts?.confirmed ?? 0) < 2}
                    onClick={() => window.confirm("Draw both winners now? This is recorded and cannot be redone.") && post({ action: "draw" }, "Both winners drawn and recorded.")}>Draw the shemagh and kufi winners</button></div>
                  <p className="text-fine text-ash">{g.status !== "approved" ? "Approve the draw first." : data.close?.open ? "Entries are still open." : data.close?.state === "awaiting_count" ? "Record the follower count first." : (data.counts?.confirmed ?? 0) < 2 ? "Two confirmed entries are needed." : "Ready."}</p>
                </>
              ) : (
                <ul className="grid gap-3">{winners.map(({ d, e }) => (
                  <li key={d.id} className="border border-line p-4">
                    <p className="text-fine uppercase tracking-[0.2em] text-ash">{PRIZE[d.prize_key] ?? d.prize_key} winner</p>
                    <p className="mt-1 text-ui text-white">{e?.ig_handle ? `@${e.ig_handle}` : "Entry"} <span className="text-meta text-silver">({e?.reference})</span></p>
                    <p className="break-all text-meta text-silver">{e?.email_key}</p>
                    <p className="mt-1 text-fine text-ash">Drawn {dt(d.drawn_at)} from {d.eligible_count} confirmed entries.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "draw_update", prize: d.prize_key, notified: true }, "Marked as notified.")}>{d.notified_at ? `Notified ${dt(d.notified_at)}` : "Mark winner notified"}</button>
                      <select className={`${field} !w-auto`} value={d.fulfilment} aria-label="Fulfilment" onChange={(e) => post({ action: "draw_update", prize: d.prize_key, fulfilment: e.target.value }, "Fulfilment updated.")}>{["not_started", "contacted", "address_received", "dispatched", "delivered", "forfeited"].map((f) => <option key={f} value={f}>{f.replace(/_/g, " ")}</option>)}</select>
                    </div>
                  </li>))}</ul>
              )}
            </div>
          </div>
        )}
      </Async>
    </section>
  );
}
