"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, field } from "./ui";
import { WINNER_REPLY, parseDm, replyFor, type CloseState } from "@/lib/community-draw";

type Entry = { id: string; reference: string; ig_handle: string | null; email_key: string | null; draw_status: "pending" | "confirmed" | "missing_info" | "duplicate"; duplicate_of: string | null; duplicate_reason: string | null; community_match: boolean; community_status: string | null; whatsapp_verified: boolean; whatsapp_note: string | null; entered_at: string };
type Draw = { id: number; prize_key: string; winner_entry_id: string; eligible_count: number; drawn_at: string; notified_at: string | null; fulfilment: string };
type Check = { handleValid: boolean | null; emailValid: boolean | null; missing: string[]; duplicate: { reference: string; reason: string; status: string } | null; community: { onList: boolean; status: string | null } };
type Data = {
  exists: boolean; giveaway?: { id: string; key: string; name: string; status: string; prize_confirmed: boolean; approved_at: string | null };
  entries?: Entry[]; draws?: Draw[]; followerCounts?: { id: number; followers: number; as_at: string; note: string | null }[];
  close?: { closesAt: string; state: CloseState | "awaiting_count"; summary: string; open: boolean; reached: boolean } | null;
  counts?: { total: number; pending: number; confirmed: number; missing_info: number; duplicate: number };
};
const LABEL: Record<string, string> = { pending: "Pending", confirmed: "Confirmed", missing_info: "Missing information", duplicate: "Duplicate" };
const TONE: Record<string, string> = { pending: "text-silver", confirmed: "text-white", missing_info: "text-gold", duplicate: "text-ash" };
const dt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }) : "–");
const PRIZE: Record<string, string> = { shemagh: "First prize: shemagh", kufi: "Second prize: kufi" };
const listText = (c: { onList: boolean; status: string | null }) => (!c.onList ? (c.status === "bounced" ? "Email bounced" : "Not on the community list") : c.status === "subscribed" ? "On the list, email confirmed" : c.status === "pending" ? "On the list, email not confirmed yet" : "On the list, unsubscribed");
const Chip = ({ ok, children }: { ok: boolean | null; children: React.ReactNode }) => <span className={`inline-flex min-h-7 max-w-full items-center rounded-full border px-3 py-1 text-left text-fine leading-snug ${ok === true ? "border-white/40 text-white" : ok === false ? "border-gold/50 text-gold" : "border-line text-ash"}`}>{children}</span>;

/** Community Draw, built for a phone: paste a DM, see every check at once, add in one tap, tick one box to verify the WhatsApp follow (which confirms a complete entry), copy the right reply. */
export function CommunityDraw({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/community-draw");
  const [msg, setMsg] = useState(""); const [paste, setPaste] = useState(""); const [handle, setHandle] = useState(""); const [email, setEmail] = useState(""); const [check, setCheck] = useState<Check | null>(null);
  const [filter, setFilter] = useState("all"); const [q, setQ] = useState(""); const [fol, setFol] = useState(""); const [folAt, setFolAt] = useState(""); const [edit, setEdit] = useState<string | null>(null); const [eh, setEh] = useState(""); const [ee, setEe] = useState("");
  const [last, setLast] = useState<{ text: string; label: string } | null>(null); const [copied, setCopied] = useState("");
  const state = (data?.close?.state ?? null) as CloseState | null; const g = data?.giveaway;
  const post = async (body: Record<string, unknown>, ok: string) => {
    setMsg("Working…"); const r = await adminFetch<Record<string, any>>(token, "/api/admin/community-draw", { method: "POST", body });
    const blockers = (r.data.blockers as string[] | undefined)?.join(" "); setMsg(r.ok && r.data.ok !== false ? ok : blockers ? `Not done: ${blockers}` : (r.data.error as string) ?? "Could not save."); if (r.ok) reload(); return r;
  };
  const copy = async (text: string, key: string) => { try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(""), 2200); } catch { setMsg("Could not copy. Press and hold the text instead."); } };
  // Paste a DM, or type: fill the two fields, then check everything live (nothing is saved by checking).
  const fromPaste = (t: string) => { setPaste(t); const p = parseDm(t); if (p.email) setEmail(p.email.toLowerCase()); if (p.handle) setHandle(p.handle); };
  const clip = async () => { try { fromPaste(await navigator.clipboard.readText()); } catch { setMsg("Your phone blocked the paste button. Press and hold in the box and choose Paste."); } };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current); if (!handle.trim() && !email.trim()) { setCheck(null); return; }
    timer.current = setTimeout(async () => { const r = await adminFetch<Check>(token, "/api/admin/community-draw", { method: "POST", body: { action: "entry_check", handle, email } }); if (r.ok) setCheck(r.data as Check); }, 350);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [handle, email, token]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); const r = await post({ action: "entry_add", handle, email }, "Entry recorded."); if (!r.ok) return; const d = r.data;
    const entry = { draw_status: d.status, ig_handle: handle.replace(/^@/, "").toLowerCase() || null, email_key: email || null, duplicate_reason: d.duplicateReason ?? null, whatsapp_verified: false };
    const rep = replyFor(entry, state); setLast(rep); setPaste(""); setHandle(""); setEmail(""); setCheck(null);
    setMsg(d.status === "duplicate" ? `Already entered (${d.duplicateOf}). Not counted.` : d.status === "missing_info" ? "Saved as missing information." : "Saved as pending. Tick the WhatsApp box once you have checked they follow.");
  };
  const list = useMemo(() => { const n = q.trim().toLowerCase().replace(/^@/, ""); return (data?.entries ?? []).filter((x) => (filter === "all" || x.draw_status === filter) && (!n || `${x.ig_handle ?? ""} ${x.email_key ?? ""} ${x.reference}`.toLowerCase().includes(n))); }, [data, filter, q]);
  const winners = (data?.draws ?? []).map((d) => ({ d, e: data?.entries?.find((x) => x.id === d.winner_entry_id) }));
  const tabs: [string, string, number][] = [["all", "All", data?.counts?.total ?? 0], ["confirmed", "Confirmed", data?.counts?.confirmed ?? 0], ["pending", "Pending", data?.counts?.pending ?? 0], ["missing_info", "Missing information", data?.counts?.missing_info ?? 0], ["duplicate", "Duplicate", data?.counts?.duplicate ?? 0]];
  const open = g && (g.status === "draft" || g.status === "approved");
  return (
    <section aria-label="Community Draw"><h2 className="t-sub">Community Draw</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Entries arrive by Instagram DM. Paste one here, check it, tick the box when you have seen they follow the Channel, copy the reply. Private and admin-only. Joining the email list is never needed to enter: it only shows as information. WhatsApp screenshots are never stored.</p>
      <p role="status" className="mt-3 min-h-6 text-meta text-white">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && !data.exists && <button type="button" className={btn("primary", "md")} onClick={() => post({ action: "create" }, "Community Draw created as a draft.")}>Create the Community Draw</button>}
        {data?.exists && g && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-9">
            {open && (
              <form className="grid min-w-0 max-w-xl grid-cols-[minmax(0,1fr)] gap-3 border border-line p-4" onSubmit={add}>
                <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-ui font-medium text-white">Add an entry</h3><button type="button" className={btn("outline", "sm")} onClick={clip}>Paste from clipboard</button></div>
                <textarea className={`${field} h-[4.5rem] py-2`} value={paste} onChange={(e) => fromPaste(e.target.value)} placeholder="Paste the DM here (we pick out the email), or type below" autoCapitalize="none" autoCorrect="off" aria-label="Pasted message" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Instagram username"><input className={field} value={handle} onChange={(e) => setHandle(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="@username (from the chat header)" /></Field>
                  <Field label="Email address"><input type="email" inputMode="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="name@example.com" /></Field>
                </div>
                {check && (
                  <div className="flex flex-wrap gap-2" aria-live="polite">
                    <Chip ok={check.emailValid === false ? false : check.community.onList ? true : null}>{check.emailValid === false ? "Email looks wrong" : email ? listText(check.community) : "No email yet"}</Chip>
                    <Chip ok={check.duplicate ? false : true}>{check.duplicate ? (check.duplicate.reason === "email" ? `Email already entered (${check.duplicate.reference})` : check.duplicate.reason === "username" ? `Username already used (${check.duplicate.reference})` : `Already entered (${check.duplicate.reference})`) : "New entrant"}</Chip>
                    <Chip ok={check.missing.length === 0 && check.handleValid !== false}>{check.handleValid === false ? "Username looks wrong" : check.missing.length ? `Missing: ${check.missing.join(", ")}` : "Complete"}</Chip>
                  </div>)}
                <div><button type="submit" className={btn("primary", "md", "w-full sm:w-auto")} disabled={!handle.trim() && !email.trim()}>Add entry</button></div>
              </form>)}
            {last && (
              <div className="grid min-w-0 max-w-xl gap-3 border border-line p-4"><p className="text-fine uppercase tracking-[0.2em] text-ash">Reply to send: {last.label}</p><p className="whitespace-pre-wrap text-meta text-silver">{last.text}</p>
                <div className="flex gap-2"><button type="button" className={btn("primary", "md")} onClick={() => copy(last.text, "last")}>{copied === "last" ? "Copied" : "Copy reply"}</button><button type="button" className={btn("outline", "md")} onClick={() => setLast(null)}>Done</button></div></div>)}

            <div>
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter entries">{tabs.map(([k, l, n]) => <button key={k} type="button" onClick={() => setFilter(k)} className={`press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-meta ${filter === k ? "border-white text-white" : "border-line text-silver"}`}>{l}<span className="text-fine text-ash">{n}</span></button>)}</div>
              <input className={`${field} mt-3`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search username, email or reference" aria-label="Search entries" autoCapitalize="none" autoCorrect="off" />
              <ul className="mt-4 grid gap-3">
                {list.length === 0 && <li className="text-meta text-silver">No entries here.</li>}
                {list.map((x) => { const rep = replyFor(x, state); return (
                  <li key={x.id} className="border border-line p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-ui text-white">{x.ig_handle ? `@${x.ig_handle}` : "No username"}</p><p className={`text-meta ${TONE[x.draw_status]}`}>{LABEL[x.draw_status]}</p></div>
                    <p className="mt-1 break-all text-meta text-silver">{x.email_key ?? "No email"} · {x.reference}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Chip ok={x.email_key && x.community_match ? true : null}>{x.email_key ? listText({ onList: x.community_match, status: x.community_status }) : "No email"}</Chip>
                      <Chip ok={x.draw_status === "duplicate" ? false : true}>{x.draw_status === "duplicate" ? `Duplicate of ${x.duplicate_of} (${x.duplicate_reason ?? "same details"})` : "Not a repeat"}</Chip>
                      <Chip ok={x.ig_handle && x.email_key ? true : false}>{x.ig_handle && x.email_key ? "Details complete" : "Details missing"}</Chip>
                      <Chip ok={x.whatsapp_verified}>{x.whatsapp_verified ? "Follows the Channel (checked)" : "Channel follow not checked"}</Chip>
                    </div>
                    {x.draw_status !== "duplicate" && g.status !== "drawn" && (
                      <label className="mt-3 flex min-h-12 items-center gap-3 border-t border-line pt-3 text-meta text-white">
                        <input type="checkbox" className="h-6 w-6 shrink-0 accent-white" checked={x.whatsapp_verified} onChange={(e) => post({ action: "entry_whatsapp", id: x.id, verified: e.target.checked, note: "Checked by eye" }, e.target.checked ? (x.ig_handle && x.email_key ? "Verified and confirmed." : "Verified. Add the missing details to confirm.") : "Verification removed.")} />
                        I checked they follow the WhatsApp Channel</label>)}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className={btn("outline", "md")} onClick={() => copy(rep.text, x.id)}>{copied === x.id ? "Copied" : `Copy reply: ${rep.label}`}</button>
                      {x.draw_status !== "duplicate" && g.status !== "drawn" && <button type="button" className={btn("outline", "md")} onClick={() => { setEdit(edit === x.id ? null : x.id); setEh(x.ig_handle ?? ""); setEe(x.email_key ?? ""); }}>{x.draw_status === "missing_info" ? "Add missing details" : "Edit"}</button>}
                      {x.email_key && !x.community_match && g.status !== "drawn" && <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "entry_recheck", id: x.id }, "Checked against the community list.")}>Re-check list</button>}
                    </div>
                    {edit === x.id && (
                      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const r = await post({ action: "entry_update", id: x.id, handle: eh, email: ee }, "Entry updated."); if (r.ok) setEdit(null); }}>
                        <Field label="Instagram username"><input className={field} value={eh} onChange={(e) => setEh(e.target.value)} autoCapitalize="none" /></Field>
                        <Field label="Email address"><input type="email" className={field} value={ee} onChange={(e) => setEe(e.target.value)} autoCapitalize="none" /></Field>
                        <div className="flex gap-2 sm:col-span-2"><button type="submit" className={btn("primary", "md")}>Save</button><button type="button" className={btn("outline", "md")} onClick={() => setEdit(null)}>Cancel</button></div>
                      </form>)}
                  </li>); })}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-6 border-t border-line pt-6 md:grid-cols-5">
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
              {!!data.followerCounts?.length && <p className="text-fine text-ash">Latest: {data.followerCounts[0].followers} followers, true at {dt(data.followerCounts[0].as_at)}.</p>}
            </div>

            <div className="grid gap-3 border-t border-line pt-6">
              <h3 className="text-ui font-medium text-white">Status: {g.status}</h3>
              {g.status === "draft" && <div className="flex flex-wrap gap-3">
                <button type="button" className={btn("outline", "md")} onClick={() => post({ action: "prize_confirm", confirmed: !g.prize_confirmed }, g.prize_confirmed ? "Prizes unconfirmed." : "Prizes confirmed.")}>{g.prize_confirmed ? "Both prizes confirmed (tap to undo)" : "Confirm both prizes are available"}</button>
                <button type="button" className={btn("primary", "md")} onClick={() => window.confirm("Approve the Community Draw with these terms and the conditional closing date?") && post({ action: "approve" }, "Approved.")}>Approve the draw</button></div>}
            </div>

            <div className="grid gap-4 border-t border-line pt-6">
              <h3 className="text-ui font-medium text-white">The draw</h3>
              {winners.length === 0 ? (
                <>
                  <p className="max-w-2xl text-meta text-silver">After entries close, two different confirmed entrants are chosen at random: first prize (shemagh), then second prize (kufi). Only Confirmed entries are in it. It can be done once and cannot be redone.</p>
                  <div><button type="button" className={btn("primary", "md")} disabled={g.status !== "approved" || data.close?.open !== false || data.close?.state === "awaiting_count" || (data.counts?.confirmed ?? 0) < 2}
                    onClick={() => window.confirm("Draw both winners now? This is recorded and cannot be redone.") && post({ action: "draw" }, "Both winners drawn and recorded.")}>Draw the two winners</button></div>
                  <p className="text-fine text-ash">{g.status !== "approved" ? "Approve the draw first." : data.close?.open ? "Entries are still open." : data.close?.state === "awaiting_count" ? "Record the follower count first." : (data.counts?.confirmed ?? 0) < 2 ? "Two confirmed entries are needed." : "Ready."}</p>
                </>
              ) : (
                <ul className="grid gap-3">{winners.map(({ d, e }) => (
                  <li key={d.id} className="border border-line p-4">
                    <p className="text-fine uppercase tracking-[0.2em] text-ash">{PRIZE[d.prize_key] ?? d.prize_key}</p>
                    <p className="mt-1 text-ui text-white">{e?.ig_handle ? `@${e.ig_handle}` : "Entry"} <span className="text-meta text-silver">({e?.reference})</span></p><p className="break-all text-meta text-silver">{e?.email_key}</p>
                    <p className="mt-1 text-fine text-ash">Drawn {dt(d.drawn_at)} from {d.eligible_count} confirmed entries.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" className={btn("outline", "md")} onClick={() => copy(WINNER_REPLY(d.prize_key as "shemagh" | "kufi"), `w${d.id}`)}>{copied === `w${d.id}` ? "Copied" : "Copy winner message"}</button>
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
