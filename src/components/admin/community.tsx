"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, Table, Td, field, money } from "./ui";
import { TERMS_TEMPLATE } from "@/lib/giveaway-template";
import plan from "../../../data/whatsapp-plan.json";
import { CommunityDraw } from "./community-draw";
import { LINK_SOURCES, LINK_TARGETS, trackedUrl } from "@/lib/tracked-links";

type Counts = Record<string, number>;
type Giveaway = { id: string; key: string; name: string; prize: string; prize_confirmed: boolean; eligibility: string; instructions: string; terms: string; opens_at: string | null; closes_at: string | null; keyword: string | null; status: string; cost_pence: number; counts: { total: number; valid: number; pending: number; invalid: number; instagram: number; web: number; optedIntoEmail: number }; draw: { winner_entry_id: string | null; eligible_count: number; drawn_at: string; notified_at: string | null; fulfilment: string; randomness: string } | null };
type Entry = { id: string; reference: string; email: string; first_name: string | null; route: string; ig_handle: string | null; status: string; note: string | null; marketing_consent: boolean; created_at: string };
type Data = {
  config: { whatsappChannelUrl: string | null; whatsappGroupUrl: string | null; whatsappFollowers?: number | null; whatsappFollowersAt?: string | null };
  email: { total: number; subscribed: number; pending: number; unsubscribed: number; bounced: number; new7: number; new30: number; bySource: Counts; interests: Counts };
  whatsapp: { channel: { total: number; last7: number; last30: number; bySource: Counts }; group: { total: number; last7: number; last30: number; bySource: Counts } };
  winter: { registrants: number; withMarketingConsent: number; codesIssued: number; codesRedeemed: number };
  giveaways: Giveaway[]; entries?: Entry[]; queue?: Record<string, string>;
  sends: { last30: number; delivered: number; failed: number; byTemplate: Counts };
  attributed: { bySource: Record<string, { orders: number; netPence: number }>; note: string };
  limitations: string[];
};
const dt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }) : "–");
const local = (d: string | null) => (d ? new Date(d).toISOString().slice(0, 16) : "");

export function CommunityApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <Screen token={token} />}</AdminScreen>;
}

function Screen({ token }: { token: string }) {
  const [sel, setSel] = useState<string | null>(null);
  const { data, loading, error, reload } = useAdminGet<Data>(token, `/api/admin/community${sel ? `?giveaway=${sel}` : ""}`);
  const [msg, setMsg] = useState("");
  const send = async (method: "PUT" | "POST", body: unknown, ok: string) => {
    setMsg("Working…"); const r = await adminFetch<{ blockers?: string[]; eligible?: number; ok?: boolean }>(token, "/api/admin/community", { method, body });
    setMsg(r.ok ? (r.data.ok === false ? `Not done: ${r.data.blockers?.join(" ")}` : ok) : r.data.error ?? "Could not save."); if (r.ok) reload(); return r.ok;
  };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid gap-14">
          <p role="status" className="min-h-6 text-meta text-white">{msg}</p>
          <section aria-label="Email community"><h2 className="t-sub">Email community</h2>
            <div className="mt-5 grid grid-cols-2 gap-6 md:grid-cols-4">
              <Stat label="Confirmed subscribers" value={data.email.subscribed} sub="Tapped the confirmation link" />
              <Stat label="Awaiting confirmation" value={data.email.pending} />
              <Stat label="New in 7 / 30 days" value={`${data.email.new7} / ${data.email.new30}`} />
              <Stat label="Unsubscribed" value={data.email.unsubscribed} />
            </div>
            <div className="mt-6 grid gap-8 md:grid-cols-2"><Tally title="Where they joined from" c={data.email.bySource} /><Tally title="Product interests (optional answers)" c={data.email.interests} /></div>
          </section>
          <section aria-label="WhatsApp"><h2 className="t-sub">WhatsApp</h2>
            <p className="mt-2 max-w-2xl text-meta text-silver">Paste the official links once you have created the Channel (and, later, the group). They then appear on the community page, the confirmation page and the confirmation email. Nothing is added automatically: these figures are clicks on our link, not members. The website cannot see who joins.</p>
            <WhatsAppForm c={data.config} save={(v) => send("PUT", { config: v }, "Saved. The links now appear on the site.")} />
            <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4"><Stat label="Channel clicks (7 / 30 days)" value={`${data.whatsapp.channel.last7} / ${data.whatsapp.channel.last30}`} sub={`${data.whatsapp.channel.total} all time`} /><Stat label="Group clicks (7 / 30 days)" value={`${data.whatsapp.group.last7} / ${data.whatsapp.group.last30}`} sub={`${data.whatsapp.group.total} all time`} /></div>
          </section>
          <section aria-label="Winter registration"><h2 className="t-sub">Winter Collection registrations</h2>
            <div className="mt-5 grid grid-cols-2 gap-6 md:grid-cols-4"><Stat label="Registrants" value={data.winter.registrants} /><Stat label="Also agreed to marketing" value={data.winter.withMarketingConsent} sub="A separate tick" /><Stat label="£5 codes issued" value={data.winter.codesIssued} /><Stat label="Codes redeemed" value={data.winter.codesRedeemed} /></div></section>
          <section aria-label="Emails and revenue"><h2 className="t-sub">Emails and revenue</h2>
            <div className="mt-5 grid grid-cols-2 gap-6 md:grid-cols-4"><Stat label="Emails sent (30 days)" value={data.sends.last30} sub={`${data.sends.delivered} sent, ${data.sends.failed} failed`} /></div>
            <div className="mt-6"><h3 className="text-meta font-medium text-white">Orders from tagged links (last 90 days)</h3>
              {Object.keys(data.attributed.bySource).length ? <Table head={["Source / campaign", "Orders", "Revenue after refunds"]}>{Object.entries(data.attributed.bySource).map(([k, v]) => <tr key={k}><Td>{k}</Td><Td>{v.orders}</Td><Td>{money(v.netPence)}</Td></tr>)}</Table> : <p className="mt-2 text-meta text-silver">None yet.</p>}
              <p className="mt-2 text-fine text-ash">{data.attributed.note}</p></div>
          </section>
          <WhatsAppQueue queue={data.queue ?? {}} send={send} />
          <LinkBuilder token={token} whatsappSet={Boolean(data.config.whatsappChannelUrl)} />
          <CommunityDraw token={token} />
          <GiveawaySection data={data} sel={sel} setSel={setSel} send={send} />
          <section aria-label="What these numbers can and cannot tell you"><h2 className="t-sub">Limits of the data</h2><ul className="mt-3 grid max-w-2xl gap-2 text-meta text-silver">{data.limitations.map((l) => <li key={l}>{l}</li>)}</ul></section>
        </div>
      )}
    </Async>
  );
}
const Tally = ({ title, c }: { title: string; c: Counts }) => (
  <div><h3 className="text-meta font-medium text-white">{title}</h3>{Object.keys(c).length ? <ul className="mt-2 space-y-1 text-meta text-silver">{Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k} className="flex justify-between gap-6"><span>{k.replace(/_/g, " ")}</span><span className="tabular text-white">{v}</span></li>)}</ul> : <p className="mt-2 text-meta text-ash">Nothing yet.</p>}</div>
);

function WhatsAppForm({ c, save }: { c: Data["config"]; save: (v: Data["config"]) => Promise<boolean> }) {
  const [ch, setCh] = useState(c.whatsappChannelUrl ?? ""); const [gr, setGr] = useState(c.whatsappGroupUrl ?? ""); const [fol, setFol] = useState(c.whatsappFollowers == null ? "" : String(c.whatsappFollowers));
  return (
    <form className="mt-5 grid max-w-2xl gap-4" onSubmit={(e) => { e.preventDefault(); void save({ whatsappChannelUrl: ch.trim() || null, whatsappGroupUrl: gr.trim() || null, whatsappFollowers: fol.trim() === "" ? null : Number(fol) }); }}>
      <Field label="Official WhatsApp Channel link" hint="Looks like https://whatsapp.com/channel/..."><input className={field} value={ch} onChange={(e) => setCh(e.target.value)} placeholder="Not set yet" /></Field>
      <Field label="Official WhatsApp group link (optional, launch second)" hint="Looks like https://chat.whatsapp.com/..."><input className={field} value={gr} onChange={(e) => setGr(e.target.value)} placeholder="Not set yet" /></Field>
      <Field label="Channel followers (type in from the WhatsApp app)" hint={c.whatsappFollowersAt ? `Self-reported on ${c.whatsappFollowersAt}. The website cannot read follower numbers.` : "Self-reported. The website cannot read follower numbers."}><input className={field} inputMode="numeric" value={fol} onChange={(e) => setFol(e.target.value)} /></Field>
      <div><button type="submit" className={btn("primary", "sm")}>Save links</button></div>
    </form>
  );
}

function GiveawaySection({ data, sel, setSel, send }: { data: Data; sel: string | null; setSel: (k: string | null) => void; send: (m: "PUT" | "POST", b: unknown, ok: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<Partial<Giveaway> | null>(null); const [ig, setIg] = useState(""); const g = data.giveaways.find((x) => x.key === sel) ?? null;
  const newDraft = () => setDraft({ key: "community-giveaway", name: "Yaqeen community giveaway", prize: "", prize_confirmed: false, eligibility: "UK residents aged 18 or over.", instructions: "Enter free on this page, or send the direct message JOINED YAQEEN COMMUNITY to us on Instagram. Joining our email community or WhatsApp Channel is welcome but never required.", terms: TERMS_TEMPLATE, keyword: "JOINED YAQEEN COMMUNITY", cost_pence: 0 });
  return (
    <section aria-label="Giveaways"><h2 className="t-sub">Giveaways</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Nothing is public until you approve it with a confirmed prize, full terms and both dates. Entry is free and never needs marketing consent. Instagram entries are recorded by hand: the website has no access to your Instagram messages.</p>
      <div className="mt-4"><button type="button" onClick={newDraft} className={btn("outline", "sm")}>New giveaway from the template</button></div>
      {draft && (
        <form className="mt-6 grid max-w-3xl gap-4" onSubmit={async (e) => { e.preventDefault(); if (await send("POST", { action: "giveaway_save", giveaway: draft }, "Draft saved.")) setDraft(null); }}>
          <Field label="Short key (the page is /giveaway/key)"><input className={field} value={draft.key ?? ""} onChange={(e) => setDraft({ ...draft, key: e.target.value })} /></Field>
          <Field label="Name"><input className={field} value={draft.name ?? ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Field label="Prize (colour, size, details)"><input className={field} value={draft.prize ?? ""} onChange={(e) => setDraft({ ...draft, prize: e.target.value })} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={draft.prize_confirmed === true} onChange={(e) => setDraft({ ...draft, prize_confirmed: e.target.checked })} />The prize is confirmed available</label>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Opens (UK time)"><input type="datetime-local" className={field} value={local(draft.opens_at ?? null)} onChange={(e) => setDraft({ ...draft, opens_at: e.target.value ? new Date(e.target.value + ":00").toISOString() : null })} /></Field><Field label="Closes (UK time)"><input type="datetime-local" className={field} value={local(draft.closes_at ?? null)} onChange={(e) => setDraft({ ...draft, closes_at: e.target.value ? new Date(e.target.value + ":00").toISOString() : null })} /></Field></div>
          <Field label="Eligibility"><input className={field} value={draft.eligibility ?? ""} onChange={(e) => setDraft({ ...draft, eligibility: e.target.value })} /></Field>
          <Field label="Entry instructions"><textarea className={`${field} h-24 py-2`} value={draft.instructions ?? ""} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} /></Field>
          <Field label="Terms and conditions (replace every [bracket]; consider a legal check)"><textarea className={`${field} h-72 py-2`} value={draft.terms ?? ""} onChange={(e) => setDraft({ ...draft, terms: e.target.value })} /></Field>
          <div className="flex gap-3"><button type="submit" className={btn("primary", "sm")}>Save draft</button><button type="button" onClick={() => setDraft(null)} className={btn("outline", "sm")}>Cancel</button></div>
        </form>
      )}
      <div className="mt-6">{data.giveaways.length === 0 ? <p className="text-meta text-silver">No giveaways yet.</p> : (
        <Table head={["Giveaway", "Status", "Entries (valid)", "Closes", ""]}>{data.giveaways.map((x) => <tr key={x.id}><Td>{x.name}</Td><Td>{x.status}</Td><Td>{x.counts.total} ({x.counts.valid})</Td><Td>{dt(x.closes_at)}</Td><Td><button type="button" className="underline underline-offset-4" onClick={() => setSel(sel === x.key ? null : x.key)}>{sel === x.key ? "Hide" : "Open"}</button></Td></tr>)}</Table>)}</div>
      {g && (
        <div className="mt-8 grid gap-5 border-t border-line pt-6">
          <h3 className="text-ui font-medium text-white">{g.name}</h3>
          <p className="text-meta text-silver">Web entries {g.counts.web}, Instagram {g.counts.instagram}, also opted into email (separately) {g.counts.optedIntoEmail}. Public page: /giveaway/{g.key}</p>
          <div className="flex flex-wrap gap-3">
            {g.status === "draft" && <>
              <button type="button" className={btn("outline", "sm")} onClick={() => setDraft(g)}>Edit draft</button>
              <button type="button" className={btn("primary", "sm")} onClick={() => window.confirm("Approve and publish this giveaway page with these terms and dates?") && send("POST", { action: "giveaway_approve", id: g.id }, "Approved. The page is live when it opens.")}>Approve and publish</button></>}
            {g.status === "approved" && <button type="button" className={btn("outline", "sm")} onClick={() => send("POST", { action: "giveaway_close", id: g.id }, "Closed.")}>Close entries now</button>}
            {(g.status === "drawn" || g.status === "closed") && <button type="button" className={btn("outline", "sm")} onClick={() => window.confirm("Erase the personal details of every entrant? Only possible 90 days after closing.") && send("POST", { action: "giveaway_purge", id: g.id }, "Entrant details erased.")}>Erase entrant details (after 90 days)</button>}
            {(g.status === "approved" || g.status === "closed") && <button type="button" className={btn("primary", "sm")} onClick={() => window.confirm("Draw the winner now? This is recorded and cannot be redone.") && send("POST", { action: "draw", id: g.id }, "Winner drawn and recorded.")}>Draw the winner</button>}
          </div>
          {g.status !== "draft" && <form className="flex max-w-md items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await send("POST", { action: "ig_entry", id: g.id, handle: ig }, "Instagram entry recorded.")) setIg(""); }}><Field label="Record an Instagram DM entry (username)"><input className={field} value={ig} onChange={(e) => setIg(e.target.value)} placeholder="username" /></Field><button type="submit" className={btn("outline", "sm")}>Add</button></form>}
          {g.draw && (() => { const w = data.entries?.find((e) => e.id === g.draw?.winner_entry_id); return (
            <div className="grid gap-2 text-meta text-silver"><p className="text-white">Winner drawn {dt(g.draw.drawn_at)} from {g.draw.eligible_count} valid entries.</p><p>{w ? `${w.route === "instagram" ? `Instagram @${w.ig_handle}` : w.email} (reference ${w.reference})` : "Open the entries to see the winner."}</p><p className="text-fine text-ash">Record: {g.draw.randomness}</p>
              <div className="flex flex-wrap items-center gap-3"><button type="button" className={btn("outline", "sm")} onClick={() => send("POST", { action: "draw_update", id: g.id, status: "notified" }, "Marked as notified.")}>{g.draw.notified_at ? `Notified ${dt(g.draw.notified_at)}` : "Mark winner notified"}</button>
                <select className={field + " !w-auto"} value={g.draw.fulfilment} onChange={(e) => send("POST", { action: "draw_update", id: g.id, fulfilment: e.target.value }, "Fulfilment updated.")}>{["not_started", "contacted", "address_received", "dispatched", "delivered", "forfeited"].map((f) => <option key={f} value={f}>{f.replace(/_/g, " ")}</option>)}</select></div></div>); })()}
          {data.entries && <Table head={["Reference", "Entrant", "Route", "Email community", "Status", ""]}>{data.entries.map((e) => <tr key={e.id}><Td>{e.reference}</Td><Td>{e.route === "instagram" ? `@${e.ig_handle}` : e.email}</Td><Td>{e.route}</Td><Td>{e.marketing_consent ? "Opted in separately" : "No"}</Td><Td>{e.status}</Td><Td>{e.status !== "invalid" ? <button type="button" className="underline underline-offset-4" onClick={() => send("POST", { action: "entry_status", id: g.id, key: e.id, status: "invalid", note: "Marked invalid by admin" }, "Entry marked invalid.")}>Mark invalid</button> : <button type="button" className="underline underline-offset-4" onClick={() => send("POST", { action: "entry_status", id: g.id, key: e.id, status: "valid" }, "Entry restored.")}>Restore</button>}</Td></tr>)}</Table>}
        </div>
      )}
    </section>
  );
}

function LinkBuilder({ token, whatsappSet }: { token: string; whatsappSet: boolean }) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com";
  const [target, setTarget] = useState("community"); const [source, setSource] = useState("instagram"); const [campaign, setCampaign] = useState(""); const [creator, setCreator] = useState(""); const [note, setNote] = useState("");
  const url = trackedUrl(site, target, source, campaign, creator);
  async function qr(format: "svg" | "png") {
    if (!url) return; const res = await fetch(`/api/admin/community/qr?format=${format}&url=${encodeURIComponent(url)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { setNote("Could not make the QR code."); return; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await res.blob()), download: `yaqeen-${target}-${source}${campaign ? `-${campaign}` : ""}.${format}` }); a.click(); URL.revokeObjectURL(a.href); setNote("Downloaded.");
  }
  return (
    <section aria-label="Tracked links and QR codes"><h2 className="t-sub">Tracked links and QR codes</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Make a link for each place you share Yaqeen, so you can see which sources bring people in. {target === "whatsapp" && !whatsappSet ? "The WhatsApp link only works once you have saved the Channel link above (until then it sends people to the community page)." : ""}</p>
      <div className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Field label="Where does it point?"><select className={field} value={target} onChange={(e) => setTarget(e.target.value)}>{LINK_TARGETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Where will you share it?"><select className={field} value={source} onChange={(e) => setSource(e.target.value)}>{LINK_SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Campaign name (optional)"><input className={field} value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="e.g. winter-launch" /></Field>
        <Field label="Creator or partner code (optional)"><input className={field} value={creator} onChange={(e) => setCreator(e.target.value)} placeholder="e.g. ustadh-name" /></Field>
      </div>
      {url && <div className="mt-5 grid max-w-3xl gap-3"><input readOnly className={field} value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Tracked link" />
        <div className="flex flex-wrap gap-3"><button type="button" className={btn("outline", "sm")} onClick={() => navigator.clipboard.writeText(url).then(() => setNote("Link copied."))}>Copy link</button><button type="button" className={btn("outline", "sm")} onClick={() => qr("png")}>Download QR (PNG)</button><button type="button" className={btn("outline", "sm")} onClick={() => qr("svg")}>Download QR (SVG, for print)</button></div></div>}
      <p role="status" className="mt-2 min-h-5 text-meta text-white">{note}</p>
    </section>
  );
}

type PlanPost = { date: string; type: string; title: string; message: string; cta: string; asset: string; source: { ref: string; text: string; translation: string } | null; founderToConfirm?: string };
function WhatsAppQueue({ queue, send }: { queue: Record<string, string>; send: (m: "PUT" | "POST", b: unknown, ok: string) => Promise<boolean> }) {
  const posts = (plan as unknown as { posts: PlanPost[] }).posts; const [open, setOpen] = useState<string | null>(null); const [copied, setCopied] = useState("");
  const today = new Date().toISOString().slice(0, 10); const upcoming = posts.filter((p) => p.date >= today).slice(0, 6);
  const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <section aria-label="WhatsApp content queue"><h2 className="t-sub">WhatsApp content queue</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">The next posts, with the finished image, the copy-ready message and the source. WhatsApp offers no official way to post to a Channel automatically, so you copy the message, save the image, post it in the app, then mark it posted. Check every religious reference before approving.</p>
      <ul className="mt-5 grid max-w-3xl gap-4">{(upcoming.length ? upcoming : posts.slice(-3)).map((p) => (
        <li key={p.date} className="border border-line p-4">
          <button type="button" className="flex w-full items-center justify-between gap-4 text-left" onClick={() => setOpen(open === p.date ? null : p.date)}><span className="text-ui text-white">{day(p.date)}: {p.title}</span><span className="text-meta text-silver">{queue[p.date] ?? "draft"}</span></button>
          {open === p.date && (
            <div className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.asset} alt={`${p.title} image`} className="w-40 border border-line" />
              <div className="grid gap-3"><pre className="whitespace-pre-wrap font-sans text-meta text-silver">{p.message}</pre>
                {p.source && <p className="text-fine text-ash">Source: {p.source.ref}. {p.source.translation}</p>}
                {p.founderToConfirm && <p className="text-fine text-gold">Confirm before posting: {p.founderToConfirm}</p>}
                <div className="flex flex-wrap gap-3"><button type="button" className={btn("outline", "sm")} onClick={() => navigator.clipboard.writeText(p.message).then(() => setCopied(p.date))}>{copied === p.date ? "Copied" : "Copy message"}</button><a className={btn("outline", "sm")} href={p.asset} download>Save image</a>
                  {["approved", "posted", "skipped"].map((st) => <button key={st} type="button" className={btn(queue[p.date] === st ? "primary" : "outline", "sm")} onClick={() => send("POST", { action: "queue_status", key: p.date, status: st }, `Marked ${st}.`)}>{st}</button>)}</div></div>
            </div>)}
        </li>))}</ul>
    </section>
  );
}
