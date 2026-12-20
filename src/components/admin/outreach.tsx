"use client";

import { useMemo, useState } from "react";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, Table, Td, field, money } from "./ui";
import { btn } from "@/components/ui/button";
import { FRAMEWORKS, FRAMEWORK_LABEL, compareQuotes, recommendPurchase, type Framework, type Quote } from "@/lib/outreach/crm";

type R = Record<string, unknown>;
type Data = { testOrganisationIds?: string[]; migration: "applied" | "not_applied"; organisations: R[]; contacts: R[]; evidence: R[]; opportunities: R[]; drafts: R[]; suppliers: R[]; quotes: R[]; suppressions: R[]; communications: R[]; approvals: R[]; links: R[]; leads: R[]; pipeline: { by: Record<string, { count: number; valuePence: number }>; replyRatePct: number | null; meetingRatePct: number | null; winRatePct: number | null; wonRevenuePence: number }; gmail: string; sends: string };
const SEGMENTS: [string, string][] = [["masjid", "Masjid or institution"], ["academy", "Qur'an academy"], ["event", "Event organiser"], ["nikah_wedding", "Nikah and wedding"], ["retailer", "Clothing retailer"], ["corporate_gifting", "Corporate gifting"], ["creator", "Creator or affiliate"], ["other", "Other"]];
const SIGNALS: [string, string][] = [["audience", "Has an audience for our products"], ["gifting_occasion", "Gifting occasion"], ["buys_apparel", "Buys apparel or gifts"], ["uk_based", "UK based"], ["contact_published", "Contact is published"], ["recent_activity", "Recent activity"]];
const TABS = [["today", "Today"], ["prospects", "Prospects"], ["pipeline", "Pipeline"], ["suppliers", "Suppliers"], ["drafts", "Drafts"]] as const;
const s = (v: unknown) => (v == null ? "" : String(v));

export function OutreachScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/outreach");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("today");
  const [msg, setMsg] = useState("");
  async function post(body: Record<string, unknown>, ok = "Saved.") { const r = await adminFetch<{ blockers?: string[]; note?: string }>(token, "/api/admin/outreach", { method: "POST", body }); setMsg(r.ok ? (r.data.blockers?.length ? `Blocked by the safety checks: ${r.data.blockers.join(" ")}` : r.data.note ?? ok) : r.data.error ?? "Could not save."); if (r.ok) await reload(); return r; }
  async function postGmail(body: Record<string, unknown>) { const r = await adminFetch<{ note?: string }>(token, "/api/admin/outreach/gmail", { method: "POST", body }); setMsg(r.ok ? r.data.note ?? "Done." : r.data.error ?? "Could not do that."); if (r.ok) await reload(); return r; }
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div>
          {data.migration === "not_applied" && <p role="alert" className="mb-6 max-w-2xl text-meta text-gold">The sales database tables are not set up yet.</p>}
          <p className="max-w-2xl text-meta text-silver">Nothing on this screen sends an email. Gmail is {data.gmail === "not_connected" ? "not connected yet" : "connected"}; every draft needs your approval first, and sending is a separate, later step.</p>
          <nav aria-label="Sections" className="mt-6 flex gap-1 overflow-x-auto">{TABS.map(([id, label]) => <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`press inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-meta font-medium ${tab === id ? "bg-white text-black" : "text-silver hover:text-white"}`}>{label}{id === "drafts" && data.approvals.length > 0 ? ` (${data.approvals.length})` : ""}</button>)}</nav>
          <p role="status" className="mt-4 min-h-6 text-meta text-silver">{msg}</p>
          <div className="mt-4">
            {tab === "today" && <Today d={data} go={setTab} token={token} post={post} />}
            {tab === "prospects" && <Prospects d={data} post={post} />}
            {tab === "pipeline" && <Pipeline d={data} post={post} />}
            {tab === "suppliers" && <Suppliers d={data} post={post} />}
            {tab === "drafts" && <Drafts d={data} post={post} postGmail={postGmail} />}
          </div>
        </div>
      )}
    </Async>
  );
}

type Post = (b: Record<string, unknown>, ok?: string) => Promise<unknown>;

type GmailState = { connected: boolean; connection: { account_email: string; last_sync_at: string | null; last_error: string | null; status: string } | null; missingSettings: string[]; mailbox: string; canSend: boolean };
function GmailPanel({ token }: { token: string }) {
  const { data, loading, reload } = useAdminGet<GmailState>(token, "/api/admin/outreach/gmail");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(action: string) { if (busy) return; setBusy(true); try { await act2(action); } finally { setBusy(false); } }
  async function act2(action: string) { const r = await adminFetch<{ url?: string; recorded?: number; ignored?: number; needsReview?: number; unreadable?: number }>(token, "/api/admin/outreach/gmail", { method: "POST", body: { action } }); if (!r.ok) { setNote(r.data.error ?? "Could not do that."); return; } if (r.data.url) { window.location.href = r.data.url; return; } setNote(action === "sync" ? `Synced: ${r.data.recorded} recorded, ${r.data.ignored} ignored, ${r.data.needsReview} need a look.${r.data.unreadable ? ` ${r.data.unreadable} message(s) could not be read; press Sync again in a minute.` : ""}` : "Done."); await reload(); }
  if (loading || !data) return null;
  return (
    <section aria-labelledby="gm-h"><h2 id="gm-h" className="t-label mb-3">Gmail ({data.mailbox})</h2>
      {data.connected ? <p className="text-meta text-silver">Connected for reading and drafts only. It cannot send. Last sync {data.connection?.last_sync_at ? dateShort(data.connection.last_sync_at) : "never"}.{data.connection?.last_error ? ` Last error: ${data.connection.last_error}` : ""}</p>
        : data.missingSettings.length ? <p className="max-w-2xl text-meta text-silver">Not connected. Still missing on the server: {data.missingSettings.join(", ")}. Once they are added, a Connect button appears here.</p>
        : <p className="text-meta text-silver">Not connected yet.</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        {!data.connected && data.missingSettings.length === 0 && <button type="button" className={btn("primary", "sm")} onClick={() => act("start")}>Connect Gmail</button>}
        {data.connected && <><button type="button" className={btn("outline", "sm")} disabled={busy} onClick={() => act("sync")}>{busy ? "Syncing…" : "Sync replies now"}</button><button type="button" className={btn("outline", "sm")} onClick={() => act("disconnect")}>Disconnect</button></>}
      </div>
      <p role="status" className="mt-2 text-meta text-silver">{note}</p>
    </section>
  );
}

function Today({ d, go, token, post }: { d: Data; go: (t: (typeof TABS)[number][0]) => void; token: string; post: Post }) {
  const today = new Date().toISOString().slice(0, 10);
  const test = new Set(d.testOrganisationIds ?? []);
  const due = d.organisations.filter((o) => !test.has(s(o.id)) && o.next_action_on && s(o.next_action_on) <= today && !["won", "lost", "suppressed", "disqualified"].includes(s(o.status)));
  const open = d.opportunities.filter((o) => !["won", "lost"].includes(s(o.stage)));
  const weighted = d.pipeline.by;
  return (
    <div className="grid gap-8">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Waiting for your approval" value={d.approvals.length} sub={<button type="button" onClick={() => go("drafts")} className="underline underline-offset-4">Review drafts</button>} tone={d.approvals.length ? "warn" : undefined} />
        <Stat label="Follow-ups due" value={due.length} sub="Organisations with a next action today or earlier" />
        <Stat label="Open opportunities" value={open.length} sub={`Value ${money(open.reduce((n, o) => n + (Number(o.value_pence) || 0), 0))} (your estimates)`} />
        <Stat label="Won revenue" value={money(d.pipeline.wonRevenuePence)} sub="Actual figures only" />
      </div>
      <div className="grid gap-6 sm:grid-cols-3">
        <Stat label="Reply rate" value={d.pipeline.replyRatePct == null ? "No data" : `${d.pipeline.replyRatePct}%`} />
        <Stat label="Meeting rate" value={d.pipeline.meetingRatePct == null ? "No data" : `${d.pipeline.meetingRatePct}%`} />
        <Stat label="Win rate" value={d.pipeline.winRatePct == null ? "No data" : `${d.pipeline.winRatePct}%`} sub={`${weighted.won?.count ?? 0} won, ${weighted.lost?.count ?? 0} lost`} />
      </div>
      <GmailPanel token={token} />
      <section aria-labelledby="lead-h"><h2 id="lead-h" className="t-label mb-3">New enquiries from your links</h2>
        {d.leads.filter((l) => l.status === "new").length === 0 ? <Empty>No enquiries yet.</Empty> : <ul className="divide-y divide-line border-t border-line">{d.leads.filter((l) => l.status === "new").map((l) => <li key={s(l.id)} className="flex flex-wrap items-center justify-between gap-3 py-3 text-meta text-silver"><span><span className="text-white">{s(d.organisations.find((o) => o.id === l.organisation_id)?.name)}</span> · {s(l.kind).replace("_", " ")}{l.quantity ? ` · ${s(l.quantity)}` : ""} · {s(l.contact_name)} ({s(l.contact_email)}){l.message ? ` · "${s(l.message)}"` : ""}</span><button type="button" className={btn("outline", "sm")} onClick={() => post({ op: "lead_status", leadId: s(l.id), status: "handled" })}>Mark handled</button></li>)}</ul>}
      </section>
      <section aria-labelledby="due-h"><h2 id="due-h" className="t-label mb-3">Follow-up tasks</h2>
        {due.length === 0 ? <Empty>Nothing due. Add a next action to a prospect to see it here.</Empty> : <ul className="divide-y divide-line border-t border-line">{due.map((o) => <li key={s(o.id)} className="py-3 text-meta text-silver"><span className="text-white">{s(o.name)}</span> · {s(o.next_action)} · due {dateShort(s(o.next_action_on))}</li>)}</ul>}
      </section>
    </div>
  );
}

function Prospects({ d, post }: { d: Data; post: Post }) {
  const [sel, setSel] = useState("");
  const [seg, setSeg] = useState("");
  const orgs = d.organisations.filter((o) => !seg || o.segment === seg);
  const o = d.organisations.find((x) => s(x.id) === sel);
  const [f, setF] = useState({ name: "", segment: "masjid", domain: "", website: "" });
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <h2 className="t-label mb-3">Add an organisation</h2>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); post({ op: "add_org", ...f, domain: f.domain || null, website: f.website || null }).then(() => setF({ ...f, name: "", domain: "", website: "" })); }}>
          <Field label="Name"><input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Type"><select className={field} value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value })}>{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Website domain" hint="Example: example.org. Used to stop duplicates and check addresses."><input className={field} value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value })} /></Field>
          <button className={btn("primary", "sm")} type="submit">Add</button>
        </form>
        <h2 className="t-label mb-3 mt-10">Organisations</h2>
        <label className="mb-3 block text-meta text-silver">Filter <select className={`${field} mt-1`} value={seg} onChange={(e) => setSeg(e.target.value)}><option value="">All types</option>{SEGMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        {orgs.length === 0 ? <Empty>No organisations yet.</Empty> : <ul className="divide-y divide-line border-t border-line">{orgs.map((x) => <li key={s(x.id)}><button type="button" onClick={() => setSel(s(x.id))} className={`press flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left text-meta ${sel === s(x.id) ? "text-white" : "text-silver hover:text-white"}`}><span>{s(x.name)}<span className="block text-fine text-ash">{SEGMENTS.find(([v]) => v === x.segment)?.[1]} · {s(x.status)}</span></span><span className="tabular text-fine text-ash">{x.qualification_score == null ? "" : `${s(x.qualification_score)}/100`}</span></button></li>)}</ul>}
      </div>
      <div>{o ? <OrgDetail d={d} org={o} post={post} /> : <Empty>Choose an organisation to see its evidence, contacts and drafts.</Empty>}</div>
    </div>
  );
}

function OrgDetail({ d, org, post }: { d: Data; org: R; post: Post }) {
  const id = s(org.id);
  const ev = d.evidence.filter((e) => e.organisation_id === id); const cs = d.contacts.filter((c) => c.organisation_id === id);
  const [e, setE] = useState({ fact: "", sourceUrl: "", signal: "audience" });
  const [c, setC] = useState({ name: "", email: "", addressStatus: "guess", lawfulBasis: "" });
  const [dr, setDr] = useState({ contactId: "", framework: "prospecting" as Framework, ask: "", product: "", useModel: false });
  const [opp, setOpp] = useState({ title: "", value: "" });
  const [lk, setLk] = useState({ kind: "wholesale", headline: "", intro: "", days: "14", giftHandle: "", giftMaxQty: "0", qty: "" });
  const [url, setUrl] = useState("");
  return (
    <div className="grid gap-8">
      <div><h2 className="t-title text-white">{s(org.name)}</h2><p className="mt-1 text-fine text-ash">{s(org.domain) || "No domain recorded"} · {s(org.status)}</p></div>
      <section><h3 className="t-label mb-3">Evidence (every fact needs a source link)</h3>
        {ev.length === 0 ? <Empty>No evidence yet. Drafts cannot be written without it.</Empty> : <ul className="divide-y divide-line border-t border-line">{ev.map((x) => <li key={s(x.id)} className="py-2 text-meta text-silver">{s(x.fact)} <a className="underline underline-offset-4" href={s(x.source_url)} target="_blank" rel="noreferrer">source</a> <span className="text-ash">{s(x.signal)}</span></li>)}</ul>}
        <form className="mt-3 grid gap-2" onSubmit={(ev2) => { ev2.preventDefault(); post({ op: "add_evidence", organisationId: id, fact: e.fact, sourceUrl: e.sourceUrl, signal: e.signal }).then(() => setE({ ...e, fact: "", sourceUrl: "" })); }}>
          <Field label="What you found"><input className={field} value={e.fact} onChange={(x) => setE({ ...e, fact: x.target.value })} required /></Field>
          <Field label="Source link"><input className={field} type="url" value={e.sourceUrl} onChange={(x) => setE({ ...e, sourceUrl: x.target.value })} required placeholder="https://" /></Field>
          <Field label="Signal"><select className={field} value={e.signal} onChange={(x) => setE({ ...e, signal: x.target.value })}>{SIGNALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <button className={btn("outline", "sm")} type="submit">Add evidence</button>
        </form>
      </section>
      <section><h3 className="t-label mb-3">Contacts</h3>
        {cs.length === 0 ? <Empty>No contacts yet.</Empty> : <ul className="divide-y divide-line border-t border-line">{cs.map((x) => <li key={s(x.id)} className="py-2 text-meta text-silver">{s(x.name) || "Unnamed"} · {s(x.email)} · {s(x.address_status)}</li>)}</ul>}
        <form className="mt-3 grid gap-2" onSubmit={(ev2) => { ev2.preventDefault(); post({ op: "add_contact", organisationId: id, name: c.name || null, email: c.email || null, addressStatus: c.addressStatus, lawfulBasis: c.lawfulBasis || null }).then(() => setC({ ...c, name: "", email: "" })); }}>
          <Field label="Name"><input className={field} value={c.name} onChange={(x) => setC({ ...c, name: x.target.value })} /></Field>
          <Field label="Email"><input className={field} type="email" value={c.email} onChange={(x) => setC({ ...c, email: x.target.value })} /></Field>
          <Field label="Address status" hint="Only verified addresses are used."><select className={field} value={c.addressStatus} onChange={(x) => setC({ ...c, addressStatus: x.target.value })}>{["verified", "risky", "guess", "invalid"].map((v) => <option key={v}>{v}</option>)}</select></Field>
          <Field label="Lawful basis note" hint="Why it is fine to contact this person as a business."><input className={field} value={c.lawfulBasis} onChange={(x) => setC({ ...c, lawfulBasis: x.target.value })} /></Field>
          <button className={btn("outline", "sm")} type="submit">Add contact</button>
        </form>
      </section>
      <section><h3 className="t-label mb-3">Write a draft</h3>
        <form className="grid gap-2" onSubmit={(ev2) => { ev2.preventDefault(); post({ op: "draft", organisationId: id, contactId: dr.contactId, framework: dr.framework, ask: dr.ask, product: dr.product || null, useModel: dr.useModel }, "Draft created and sent to approvals."); }}>
          <Field label="Contact"><select className={field} value={dr.contactId} onChange={(x) => setDr({ ...dr, contactId: x.target.value })} required><option value="">Choose</option>{cs.map((x) => <option key={s(x.id)} value={s(x.id)}>{s(x.name) || s(x.email)}</option>)}</select></Field>
          <Field label="Type of email"><select className={field} value={dr.framework} onChange={(x) => setDr({ ...dr, framework: x.target.value as Framework })}>{FRAMEWORKS.map((v) => <option key={v} value={v}>{FRAMEWORK_LABEL[v]}</option>)}</select></Field>
          <Field label="The one clear ask"><input className={field} value={dr.ask} onChange={(x) => setDr({ ...dr, ask: x.target.value })} required minLength={5} /></Field>
          <Field label="Product (supplier emails)"><input className={field} value={dr.product} onChange={(x) => setDr({ ...dr, product: x.target.value })} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={dr.useModel} onChange={(x) => setDr({ ...dr, useModel: x.target.checked })} />Write with AI from the evidence (uses your spending cap; blocked until the provider is connected)</label>
          <button className={btn("primary", "sm")} type="submit">Create draft</button>
        </form>
      </section>
      <section><h3 className="t-label mb-3">Personalised link for this organisation</h3>
        <ul className="mb-3 divide-y divide-line border-t border-line">{d.links.filter((x) => x.organisation_id === id).map((x) => <li key={s(x.id)} className="flex items-center justify-between gap-3 py-2 text-meta text-silver"><span>{s(x.headline)} · {s(x.kind).replace("_", " ")} · {s(x.status)} · {(x.engagement as { view: number; form_start: number } | undefined)?.view ?? 0} visits, {(x.engagement as { view: number; form_start: number } | undefined)?.form_start ?? 0} started the form</span>{x.status === "active" && <button type="button" className={btn("outline", "sm")} onClick={() => post({ op: "revoke_link", linkId: s(x.id) })}>Revoke</button>}</li>)}</ul>
        <form className="grid gap-2" onSubmit={async (ev2) => { ev2.preventDefault(); const r = await post({ op: "create_link", organisationId: id, kind: lk.kind, headline: lk.headline, intro: lk.intro || undefined, days: Number(lk.days), giftHandle: lk.giftHandle || undefined, giftMaxQty: Number(lk.giftMaxQty), qtyOptions: lk.qty.split(",").map((x) => Number(x.trim())).filter(Boolean) }, "Link created.") as { data?: { url?: string } } | undefined; setUrl(r?.data?.url ?? ""); }}>
          <Field label="Type"><select className={field} value={lk.kind} onChange={(x) => setLk({ ...lk, kind: x.target.value })}>{[["wholesale", "Wholesale and institutional"], ["corporate_gifting", "Corporate gifting"], ["nikah_gifting", "Nikah and wedding"], ["event_sponsorship", "Event sponsorship"], ["affiliate", "Affiliate"], ["creator_gift", "Creator gifting"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Headline"><input className={field} value={lk.headline} onChange={(x) => setLk({ ...lk, headline: x.target.value })} required minLength={5} placeholder="A private quote for Acme Academy" /></Field>
          <Field label="Short intro (optional)"><input className={field} value={lk.intro} onChange={(x) => setLk({ ...lk, intro: x.target.value })} /></Field>
          <Field label="Quantity choices (optional)" hint="Comma separated, e.g. 50, 100, 250"><input className={field} value={lk.qty} onChange={(x) => setLk({ ...lk, qty: x.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Approved gift (product handle)" hint="Leave empty for no gift"><input className={field} value={lk.giftHandle} onChange={(x) => setLk({ ...lk, giftHandle: x.target.value })} /></Field><Field label="Gift quantity (max 20)"><input className={field} inputMode="numeric" value={lk.giftMaxQty} onChange={(x) => setLk({ ...lk, giftMaxQty: x.target.value })} /></Field></div>
          <Field label="Expires after (days)"><input className={field} inputMode="numeric" value={lk.days} onChange={(x) => setLk({ ...lk, days: x.target.value })} /></Field>
          <button className={btn("outline", "sm")} type="submit">Create link</button>
        </form>
        {url && <p className="mt-3 break-all text-meta text-white">{url}<span className="mt-1 block text-fine text-ash">Copy it now. It is shown once. It offers nothing beyond what you set above; no prices are shown.</span></p>}
      </section>
      <section><h3 className="t-label mb-3">Add an opportunity</h3>
        <form className="grid gap-2" onSubmit={(ev2) => { ev2.preventDefault(); post({ op: "add_opportunity", organisationId: id, title: opp.title, valuePence: opp.value ? Math.round(Number(opp.value) * 100) : null }).then(() => setOpp({ title: "", value: "" })); }}>
          <Field label="Title"><input className={field} value={opp.title} onChange={(x) => setOpp({ ...opp, title: x.target.value })} required /></Field>
          <Field label="Estimated value (£)" hint="Your estimate, not a forecast."><input className={field} inputMode="decimal" value={opp.value} onChange={(x) => setOpp({ ...opp, value: x.target.value })} /></Field>
          <button className={btn("outline", "sm")} type="submit">Add</button>
        </form>
      </section>
    </div>
  );
}

function Pipeline({ d, post }: { d: Data; post: Post }) {
  const name = (id: unknown) => s(d.organisations.find((o) => o.id === id)?.name);
  const [won, setWon] = useState<Record<string, string>>({});
  return (
    <div>
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">{["prospect", "contacted", "replied", "meeting", "quoted", "won", "lost"].map((k) => <Stat key={k} label={k} value={d.pipeline.by[k]?.count ?? 0} sub={money(d.pipeline.by[k]?.valuePence ?? 0)} />)}</div>
      {d.opportunities.length === 0 ? <Empty>No opportunities yet.</Empty> : (
        <Table head={["Organisation", "Opportunity", "Estimate", "Stage", ""]} caption="Opportunities">
          {d.opportunities.map((o) => <tr key={s(o.id)}><Td>{name(o.organisation_id)}</Td><Td>{s(o.title)}</Td><Td>{money(Number(o.value_pence) || null)}</Td>
            <Td><select aria-label={`Stage for ${s(o.title)}`} className={field} value={s(o.stage)} onChange={(e) => { if (e.target.value === "won") { const v = window.prompt("Actual revenue in pounds"); if (v && Number(v) >= 0) post({ op: "set_stage", opportunityId: s(o.id), stage: "won", actualRevenuePence: Math.round(Number(v) * 100) }); } else post({ op: "set_stage", opportunityId: s(o.id), stage: e.target.value, lostReason: e.target.value === "lost" ? "Not recorded" : null }); }}>{["prospect", "contacted", "replied", "meeting", "quoted", "won", "lost"].map((x) => <option key={x}>{x}</option>)}</select></Td>
            <Td>{o.actual_revenue_pence != null ? `Actual ${money(Number(o.actual_revenue_pence))}` : ""}{won[s(o.id)]}</Td></tr>)}
        </Table>)}
      <p className="mt-4 max-w-2xl text-fine text-ash">Estimates are yours. Revenue is only counted when an opportunity is marked won with the actual amount. Rates show "No data" until there is something to measure.</p>
    </div>
  );
}

function Suppliers({ d, post }: { d: Data; post: Post }) {
  const [sup, setSup] = useState({ name: "", country: "", productFit: "", evidenceUrl: "" });
  const [q, setQ] = useState({ supplierId: "", productHandle: "", currency: "USD", unit: "", moq: "", shipping: "", dutyPct: "", fx: "", lead: "", terms: "", sample: "none", source: "" });
  const [sd, setSd] = useState({ supplierId: "", toEmail: "", contactName: "", framework: "supplier_enquiry", product: "", qty: "", ask: "Could you send one sample and your price and minimum order for this quantity?", note: "", useModel: false, checked: false });
  const [cmp, setCmp] = useState({ product: "", qty: "100", sell: "", wholesale: "", floor: "50", fee: "150" });
  const quotes: (Quote & { product: string })[] = d.quotes.map((r) => ({ supplier: s(d.suppliers.find((x) => x.id === r.supplier_id)?.name), currency: s(r.currency), unitMinor: Number(r.unit_price_minor), moq: Number(r.moq), shippingMinor: Number(r.shipping_minor), dutyBps: Number(r.duty_bps), otherMinor: Number(r.other_minor), fxToGbp: Number(r.fx_to_gbp), leadDays: r.lead_time_days == null ? null : Number(r.lead_time_days), sampleApproved: r.sample_status === "approved", source: s(r.quote_source), product: s(r.product_handle) }));
  const products = useMemo(() => [...new Set(quotes.map((x) => x.product).filter(Boolean))], [quotes]);
  const rel = quotes.filter((x) => !cmp.product || x.product === cmp.product);
  const qty = Math.max(1, Math.floor(Number(cmp.qty) || 0)); const c = compareQuotes(rel, qty);
  const pence = (v: string) => Math.round((Number(v) || 0) * 100);
  return (
    <div className="grid gap-10">
      <section>
        <h2 className="t-label mb-3">Compare landed cost and margin</h2>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="Product"><select className={field} value={cmp.product} onChange={(e) => setCmp({ ...cmp, product: e.target.value })}><option value="">All quotes</option>{products.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Quantity"><input className={field} inputMode="numeric" value={cmp.qty} onChange={(e) => setCmp({ ...cmp, qty: e.target.value })} /></Field>
          <Field label="Retail price (£)"><input className={field} inputMode="decimal" value={cmp.sell} onChange={(e) => setCmp({ ...cmp, sell: e.target.value })} /></Field>
          <Field label="Wholesale price (£)" hint="Private, never published"><input className={field} inputMode="decimal" value={cmp.wholesale} onChange={(e) => setCmp({ ...cmp, wholesale: e.target.value })} /></Field>
          <Field label="Margin floor %"><input className={field} inputMode="numeric" value={cmp.floor} onChange={(e) => setCmp({ ...cmp, floor: e.target.value })} /></Field>
          <Field label="Card fee (basis points)"><input className={field} inputMode="numeric" value={cmp.fee} onChange={(e) => setCmp({ ...cmp, fee: e.target.value })} /></Field>
        </div>
        {c.ranked.length === 0 ? <Empty>No usable quotes for that quantity. Quotes below the minimum order are excluded.</Empty> : (
          <div className="mt-4"><Table head={["Supplier", "Landed per unit", "Lead time", "Sample", "Retail margin", "Wholesale margin", "Source"]} caption="Quote comparison">
            {c.ranked.map((r) => { const base = { qty, landedPence: r.landedPence, marginFloorPct: Number(cmp.floor) || 0, paymentFeeBps: Number(cmp.fee) || 0, sampleApproved: r.sampleApproved }; const rt = cmp.sell ? recommendPurchase({ ...base, sellPence: pence(cmp.sell) }) : null; const ws = cmp.wholesale ? recommendPurchase({ ...base, sellPence: pence(cmp.wholesale), paymentFeeBps: 0 }) : null;
              return <tr key={r.supplier + r.source}><Td>{r.supplier}</Td><Td className="tabular">{money(r.landedPence)}</Td><Td>{r.leadDays == null ? "Not stated" : `${r.leadDays} days`}</Td><Td>{r.sampleApproved ? "Approved" : "Not approved"}</Td><Td>{rt ? `${rt.marginPct}%${rt.recommend ? "" : " (blocked)"}` : "–"}</Td><Td>{ws ? `${ws.marginPct}%${ws.recommend ? "" : " (blocked)"}` : "–"}</Td><Td className="text-ash">{r.source}</Td></tr>; })}
          </Table></div>)}
        {c.excluded.length > 0 && <p className="mt-3 text-fine text-ash">Excluded: {c.excluded.map((x) => `${x.supplier} (${x.reason})`).join("; ")}</p>}
        <p className="mt-3 max-w-2xl text-fine text-ash">Landed cost uses only the figures on each recorded quote. A recommendation is a document for you; nothing is ordered from here, and no order is suggested before a sample is approved.</p>
      </section>
      <div className="grid gap-10 lg:grid-cols-2">
        <section><h2 className="t-label mb-3">Add a supplier</h2>
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); post({ op: "add_supplier", name: sup.name, country: sup.country || null, productFit: sup.productFit || null, evidenceUrl: sup.evidenceUrl || null }).then(() => setSup({ name: "", country: "", productFit: "", evidenceUrl: "" })); }}>
            <Field label="Name"><input className={field} value={sup.name} onChange={(e) => setSup({ ...sup, name: e.target.value })} required /></Field>
            <Field label="Country"><input className={field} value={sup.country} onChange={(e) => setSup({ ...sup, country: e.target.value })} /></Field>
            <Field label="Products (shemaghs, kufis, thobes, djellabas, agals, bishts, Qur'ans, gift boxes...)"><input className={field} value={sup.productFit} onChange={(e) => setSup({ ...sup, productFit: e.target.value })} /></Field>
            <Field label="Evidence link"><input className={field} type="url" value={sup.evidenceUrl} onChange={(e) => setSup({ ...sup, evidenceUrl: e.target.value })} placeholder="https://" /></Field>
            <button className={btn("primary", "sm")} type="submit">Add supplier</button>
          </form>
          {d.suppliers.length === 0 ? <div className="mt-6"><Empty>No suppliers yet.</Empty></div> : <ul className="mt-6 divide-y divide-line border-t border-line">{d.suppliers.map((x) => <li key={s(x.id)} className="py-2 text-meta text-silver"><span className="text-white">{s(x.name)}</span> · {s(x.country)} · {s(x.status)}</li>)}</ul>}
        </section>
        <section className="lg:col-span-2"><h2 className="t-label mb-3">Draft an email to a supplier</h2>
          <form className="grid max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); post({ op: "supplier_draft", supplierId: sd.supplierId, toEmail: sd.toEmail, contactName: sd.contactName || undefined, framework: sd.framework, product: sd.product, qty: sd.qty ? Number(sd.qty) : undefined, ask: sd.ask, negotiationNote: sd.note || undefined, useModel: sd.useModel, addressChecked: sd.checked }, "Supplier draft created and sent to approvals."); }}>
            <Field label="Supplier"><select className={field} value={sd.supplierId} onChange={(e) => setSd({ ...sd, supplierId: e.target.value })} required><option value="">Choose</option>{d.suppliers.map((x) => <option key={s(x.id)} value={s(x.id)}>{s(x.name)}</option>)}</select></Field>
            <Field label="Their email address" hint="Use the address published by the supplier."><input className={field} type="email" value={sd.toEmail} onChange={(e) => setSd({ ...sd, toEmail: e.target.value })} required /></Field>
            <Field label="Contact first name (optional)"><input className={field} value={sd.contactName} onChange={(e) => setSd({ ...sd, contactName: e.target.value })} /></Field>
            <Field label="Type"><select className={field} value={sd.framework} onChange={(e) => setSd({ ...sd, framework: e.target.value })}><option value="supplier_enquiry">Enquiry (catalogue, minimum order, price)</option><option value="sample_request">Sample request</option><option value="supplier_negotiation">Negotiation (needs their quotation)</option></select></Field>
            <div className="grid grid-cols-2 gap-2"><Field label="Product"><input className={field} value={sd.product} onChange={(e) => setSd({ ...sd, product: e.target.value })} required placeholder="Cotton shemagh" /></Field><Field label="Quantity of interest"><input className={field} inputMode="numeric" value={sd.qty} onChange={(e) => setSd({ ...sd, qty: e.target.value })} /></Field></div>
            {sd.framework === "supplier_negotiation" && <Field label="The quotation you are replying to" hint="Required. Quote it exactly."><input className={field} value={sd.note} onChange={(e) => setSd({ ...sd, note: e.target.value })} /></Field>}
            <Field label="The one clear ask"><input className={field} value={sd.ask} onChange={(e) => setSd({ ...sd, ask: e.target.value })} required minLength={5} /></Field>
            <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={sd.checked} onChange={(e) => setSd({ ...sd, checked: e.target.checked })} />I have checked this address is the supplier's own</label>
            <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={sd.useModel} onChange={(e) => setSd({ ...sd, useModel: e.target.checked })} />Write with AI from the evidence (uses your spending cap)</label>
            <button className={btn("primary", "sm")} type="submit">Create supplier draft</button>
          </form>
        </section>
        <section><h2 className="t-label mb-3">Record a quotation you received</h2>
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); post({ op: "add_quote", supplierId: q.supplierId, productHandle: q.productHandle || null, currency: q.currency, unitMinor: Math.round(Number(q.unit) * 100), moq: Number(q.moq), shippingMinor: Math.round(Number(q.shipping || 0) * 100), dutyBps: Math.round(Number(q.dutyPct || 0) * 100), otherMinor: 0, fxToGbp: Number(q.fx), leadTimeDays: q.lead ? Number(q.lead) : null, paymentTerms: q.terms || null, sampleStatus: q.sample, quoteSource: q.source }); }}>
            <Field label="Supplier"><select className={field} value={q.supplierId} onChange={(e) => setQ({ ...q, supplierId: e.target.value })} required><option value="">Choose</option>{d.suppliers.map((x) => <option key={s(x.id)} value={s(x.id)}>{s(x.name)}</option>)}</select></Field>
            <Field label="Product"><input className={field} value={q.productHandle} onChange={(e) => setQ({ ...q, productHandle: e.target.value })} placeholder="e.g. winter djellaba" /></Field>
            <div className="grid grid-cols-2 gap-2"><Field label="Currency"><select className={field} value={q.currency} onChange={(e) => setQ({ ...q, currency: e.target.value })}>{["GBP", "USD", "EUR", "TRY", "PKR", "AED"].map((x) => <option key={x}>{x}</option>)}</select></Field><Field label="Rate to GBP" hint="1 for GBP"><input className={field} inputMode="decimal" value={q.fx} onChange={(e) => setQ({ ...q, fx: e.target.value })} required /></Field></div>
            <div className="grid grid-cols-2 gap-2"><Field label="Unit price"><input className={field} inputMode="decimal" value={q.unit} onChange={(e) => setQ({ ...q, unit: e.target.value })} required /></Field><Field label="Minimum order"><input className={field} inputMode="numeric" value={q.moq} onChange={(e) => setQ({ ...q, moq: e.target.value })} required /></Field></div>
            <div className="grid grid-cols-2 gap-2"><Field label="Shipping (total)"><input className={field} inputMode="decimal" value={q.shipping} onChange={(e) => setQ({ ...q, shipping: e.target.value })} /></Field><Field label="Import duty %"><input className={field} inputMode="decimal" value={q.dutyPct} onChange={(e) => setQ({ ...q, dutyPct: e.target.value })} /></Field></div>
            <div className="grid grid-cols-2 gap-2"><Field label="Lead time (days)"><input className={field} inputMode="numeric" value={q.lead} onChange={(e) => setQ({ ...q, lead: e.target.value })} /></Field><Field label="Sample"><select className={field} value={q.sample} onChange={(e) => setQ({ ...q, sample: e.target.value })}>{["none", "requested", "received", "approved", "rejected"].map((x) => <option key={x}>{x}</option>)}</select></Field></div>
            <Field label="Payment terms"><input className={field} value={q.terms} onChange={(e) => setQ({ ...q, terms: e.target.value })} /></Field>
            <Field label="Where this quote came from" hint="Required. Quotes are never invented."><input className={field} value={q.source} onChange={(e) => setQ({ ...q, source: e.target.value })} required placeholder="Email from supplier, 2 Jan" /></Field>
            <button className={btn("primary", "sm")} type="submit">Save quotation</button>
          </form>
        </section>
      </div>
    </div>
  );
}

function Drafts({ d, post, postGmail }: { d: Data; post: Post; postGmail: (b: Record<string, unknown>) => Promise<unknown> }) {
  const hashOf = (id: unknown) => s(d.approvals.find((a) => a.id === id)?.action_hash);
  return (
    <div className="grid gap-6">
      {d.drafts.length === 0 ? <Empty>No drafts yet. Create one from a prospect.</Empty> : d.drafts.map((x) => {
        const blockers = (x.gate_blockers as string[]) ?? []; const holds = (x.gate_holds as string[]) ?? []; const pending = s(x.status) === "pending" && hashOf(x.approval_id);
        return (
          <article key={s(x.id)} className="border-t border-line pt-5">
            <p className="text-fine text-ash">{s(x.lane) === "sales" ? "Sales" : "Procurement"} · {FRAMEWORK_LABEL[s(x.framework) as Framework] ?? s(x.framework)} · to {s(x.to_address)} · {s(x.status)}</p>
            <h2 className="mt-1 text-row font-medium text-white">{s(x.subject)}</h2>
            <pre className="mt-3 whitespace-pre-wrap font-sans text-meta text-silver">{s(x.body)}</pre>
            {((x.claims as { text: string; sourceUrl: string }[]) ?? []).map((c) => <p key={c.sourceUrl} className="mt-2 text-fine text-ash">Evidence: {c.text} (<a className="underline underline-offset-4" href={c.sourceUrl} target="_blank" rel="noreferrer">source</a>)</p>)}
            {blockers.length > 0 && <p className="mt-2 text-fine text-gold">Blocked: {blockers.join(" ")}</p>}
            {holds.length > 0 && <p className="mt-2 text-fine text-gold">Check before approving: {holds.join(" ")}</p>}
            {s(x.status) === "approved" && <div className="mt-4"><button type="button" className={btn("outline", "sm")} onClick={() => postGmail({ action: "create_draft", draftId: s(x.id) })}>Create Gmail draft (not sent)</button></div>}
            {pending && <div className="mt-4 flex gap-3"><button type="button" className={btn("primary", "sm")} onClick={() => post({ op: "decide", approvalId: x.approval_id, hash: hashOf(x.approval_id), decision: "approve" })}>Approve</button><button type="button" className={btn("outline", "sm")} onClick={() => post({ op: "decide", approvalId: x.approval_id, hash: hashOf(x.approval_id), decision: "reject" })}>Reject</button></div>}
          </article>);
      })}
      <section className="mt-6"><h2 className="t-label mb-3">Do not contact list ({d.suppressions.length})</h2>
        <form className="flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("v"); post({ op: "suppress", value: String(v), reason: "founder" }); e.currentTarget.reset(); }}><input name="v" className={field} placeholder="address or domain" aria-label="Address or domain to suppress" required /><button className={btn("outline", "sm")} type="submit">Add</button></form>
      </section>
    </div>
  );
}

export function OutreachApp({ configured }: { configured: boolean }) { return <AdminScreen configured={configured}>{(token) => <OutreachScreen token={token} />}</AdminScreen>; }
