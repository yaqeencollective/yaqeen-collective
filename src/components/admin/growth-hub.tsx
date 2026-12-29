"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, Table, Td, field, money } from "./ui";
import { GrowthScreen } from "./growth";
import { ContentQueue } from "./content-queue";
import { DEFAULT_REFERRAL } from "@/lib/customer-referral";

type Approval = { id: string; agent: string; title: string; type: string; hash: string; reason: string | null; benefit: string | null; risk: string; createdAt: string; view: { headline: string; fields: { label: string; value: string }[] } };
type Reward = { id: string; code: string; friend_email: string; status: string; friend_discount_pence: number; referrer_credit_pence: number; created_at: string };
type Partner = { code: string; name: string; status: string; terms: { model: string; percentBps: number; fixedPence: number; shareOfContributionBps: number }; discount_code: string | null; orders: number; netSalesPence: number; statement: { payablePence: number; pendingPence: number; ordersWithUnknownCost: number }; paidPence: number; owedPence: number; credited: boolean };
type Product = { handle: string; title: string; pricePence: number; costKnown: boolean };
type Hub = { approvals: Approval[]; referrals: { config: typeof DEFAULT_REFERRAL; codes: number; rewards: Reward[] }; journeys: Record<string, string | number>; partners: Partner[]; products: Product[]; missingTables: string[] };
type Commercial = { community: { subscribed: number; pending: number; newLast30: number; bySource: Record<string, number> }; whatsappClicks30d: Record<string, number>; giveawayEntries30d: number; sales30d: { orders: number; netPence: number }; referrals: { live: boolean }; notTracked: string[] };

const TABS = [["content", "Content"], ["overview", "Overview"], ["approvals", "Approvals"], ["promotions", "Promotions"], ["referrals", "Referrals"], ["emails", "Emails and journeys"], ["partners", "Partners"], ["calendar", "Creators and calendar"]] as const;
type Tab = (typeof TABS)[number][0];
const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;

export function GrowthHubApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <Hub token={token} />}</AdminScreen>;
}

function Hub({ token }: { token: string }) {
  const [tab, setTab] = useState<Tab>("content");
  useEffect(() => { const h = window.location.hash.slice(1) as Tab; if (TABS.some(([k]) => k === h)) setTab(h); }, []);
  const pick = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); };
  const hub = useAdminGet<Hub>(token, "/api/admin/growth-hub");
  const com = useAdminGet<Commercial>(token, "/api/admin/commercial");
  const pending = hub.data?.approvals.length ?? 0;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <nav aria-label="Growth sections" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
        {TABS.map(([k, label]) => <button key={k} onClick={() => pick(k)} aria-current={tab === k ? "page" : undefined} className={`press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-meta font-medium ${tab === k ? "bg-white text-black" : "text-silver hover:text-white"}`}>{label}{k === "approvals" && pending > 0 && <span className="rounded-full bg-gold px-2 text-fine text-black">{pending}</span>}</button>)}
      </nav>
      {tab === "content" && <ContentQueue token={token} initialShare={typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("url") ?? new URLSearchParams(window.location.search).get("text") ?? undefined : undefined} />}
      <Async loading={hub.loading} error={hub.error} retry={hub.reload}>
        {hub.data && tab === "overview" && <Overview hub={hub.data} com={com.data} pick={pick} />}
        {hub.data && tab === "approvals" && <Approvals token={token} rows={hub.data.approvals} reload={hub.reload} />}
        {hub.data && tab === "promotions" && <Promotions token={token} products={hub.data.products} />}
        {hub.data && tab === "referrals" && <Referrals token={token} data={hub.data.referrals} reload={hub.reload} />}
        {hub.data && tab === "emails" && <Journeys token={token} cfg={hub.data.journeys} reload={hub.reload} />}
        {hub.data && tab === "partners" && <Partners token={token} rows={hub.data.partners} reload={hub.reload} />}
        {tab === "calendar" && <GrowthScreen token={token} />}
      </Async>
    </div>
  );
}

function Overview({ hub, com, pick }: { hub: Hub; com?: Commercial | null; pick: (t: Tab) => void }) {
  const unknownCost = hub.products.filter((p) => !p.costKnown).length;
  const todo: [string, string, string, string][] = [
    [`${hub.approvals.length} item${hub.approvals.length === 1 ? "" : "s"} waiting for your approval`, "Everything agents and journeys prepare lands here first.", "#approvals", hub.approvals.length ? "Review" : ""],
    [unknownCost ? `${unknownCost} product${unknownCost === 1 ? " has" : "s have"} no recorded cost` : "", "Promotions and commissions refuse to run on unknown costs.", "/admin/finance", unknownCost ? "Enter costs" : ""],
    [hub.referrals.config.enabled && hub.referrals.config.approved ? "" : "Referral programme is off", "Switch on after the margin check passes.", "#referrals", hub.referrals.config.enabled && hub.referrals.config.approved ? "" : "Set up"],
    [hub.journeys.welcome === "off" && hub.journeys.post_purchase === "off" && hub.journeys.winback === "off" ? "Email journeys are off" : "", "Turn on proposals so welcome and review emails are prepared for you.", "#emails", "Set up"],
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <section className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        <Stat label="Subscribers" value={com?.community.subscribed ?? "–"} sub={`${com?.community.pending ?? 0} unconfirmed, ${com?.community.newLast30 ?? 0} new in 30 days`} />
        <Stat label="WhatsApp clicks, 30 days" value={Object.values(com?.whatsappClicks30d ?? {}).reduce((a, b) => a + b, 0)} sub="Clicks are not followers" />
        <Stat label="Giveaway entries, 30 days" value={com?.giveawayEntries30d ?? "–"} />
        <Stat label="Net sales, 30 days" value={money(com?.sales30d.netPence ?? 0)} sub={`${com?.sales30d.orders ?? 0} orders`} />
      </section>
      <section>
        <h2 className="t-h3 text-white">What needs you</h2>
        <ul className="mt-4 border-t border-line">
          {todo.filter((t) => t[0]).map(([a, b, href, cta]) => <li key={a} className="flex items-center justify-between gap-6 border-b border-line py-4"><span><span className="block text-row text-white">{a}</span><span className="text-meta text-silver">{b}</span></span>{cta && (href.startsWith("#") ? <button className={btn("outline", "md")} onClick={() => pick(href.slice(1) as Tab)}>{cta}</button> : <Link className={btn("outline", "md")} href={href}>{cta}</Link>)}</li>)}
          {todo.every((t) => !t[0]) && <li className="py-6 text-meta text-ash">Nothing is waiting for you.</li>}
        </ul>
      </section>
      <section className="grid gap-3 text-meta text-silver">
        <h2 className="t-h3 text-white">Other places</h2>
        <p><Link href="/admin/community" className="underline">Community, WhatsApp and giveaways</Link> · <Link href="/admin/emails" className="underline">Email studio (previews, test sends)</Link> · <Link href="/admin/agents" className="underline">Agents</Link> · <Link href="/admin/finance" className="underline">Finance and product costs</Link></p>
        {com?.notTracked.map((n) => <p key={n} className="text-ash">{n}</p>)}
      </section>
    </div>
  );
}

function Approvals({ token, rows, reload }: { token: string; rows: Approval[]; reload: () => void }) {
  const [msg, setMsg] = useState("");
  const decide = async (a: Approval, op: "approve" | "reject") => { setMsg(""); const r = await adminFetch(token, "/api/admin/agents", { method: "POST", body: op === "approve" ? { op, id: a.id, hash: a.hash } : { op, id: a.id } }); setMsg(r.ok ? (op === "approve" ? "Approved." : "Rejected.") : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  if (!rows.length) return <Empty>Nothing is waiting. Agents and journeys add work here for you to approve; nothing is ever sent or posted without you.</Empty>;
  return (
    <div className="grid gap-2">
      <p role="status" className="text-meta text-silver">One queue for everything prepared for you. {msg}</p>
      <ul className="border-t border-line">{rows.map((a) => (
        <li key={a.id} className="grid gap-3 border-b border-line py-6">
          <p className="text-fine uppercase tracking-[0.2em] text-gold">{a.agent} · {a.type.replace(/_/g, " ")}</p>
          <h3 className="text-row text-white">{a.view.headline || a.title}</h3>
          {a.reason && <p className="max-w-2xl text-meta text-silver">{a.reason}</p>}
          <dl className="grid max-w-2xl gap-1 text-meta">{a.view.fields.slice(0, 6).map((f) => <div key={f.label} className="flex gap-3"><dt className="w-32 shrink-0 text-ash">{f.label}</dt><dd className="text-silver">{f.value}</dd></div>)}</dl>
          <div className="flex gap-3"><button className={btn("primary", "md")} onClick={() => decide(a, "approve")}>Approve</button><button className={btn("outline", "md")} onClick={() => decide(a, "reject")}>Reject</button></div>
        </li>))}</ul>
    </div>
  );
}

type Verdict = { ok: boolean; reasons: string[]; subtotalPence: number; discountPence: number; paidPence: number; contributionPence: number | null; marginPct: number | null; unknownCostFor: string[] };
function Promotions({ token, products }: { token: string; products: Product[] }) {
  const [kind, setKind] = useState<"amount" | "percent">("amount"); const [val, setVal] = useState("5"); const [handle, setHandle] = useState(products[0]?.handle ?? ""); const [qty, setQty] = useState("1");
  const [res, setRes] = useState<{ verdict: Verdict; maxSafeDiscountPence: number | null } | null>(null); const [err, setErr] = useState("");
  const run = async () => { setErr(""); const n = Number(val); const r = await adminFetch<{ verdict: Verdict; maxSafeDiscountPence: number | null }>(token, "/api/admin/promotions", { method: "POST", body: { offer: kind === "amount" ? { kind, pence: Math.round(n * 100) } : { kind, percent: n }, basket: [{ handle, quantity: Math.max(1, Number(qty) || 1) }] } }); if (r.ok) setRes(r.data); else { setRes(null); setErr(r.data.error ?? "Could not test."); } };
  return (
    <div className="grid max-w-2xl gap-8">
      <p className="text-meta text-silver">Test an offer against your recorded product costs before it goes anywhere. Nothing is issued here. An offer is only safe when every product in the basket has a recorded cost and the margin stays above the floor.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Offer"><select className={field} value={kind} onChange={(e) => setKind(e.target.value as "amount" | "percent")}><option value="amount">Fixed amount (£)</option><option value="percent">Percentage (%)</option></select></Field>
        <Field label={kind === "amount" ? "Amount off (£)" : "Percent off"}><input className={field} inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} /></Field>
        <Field label="Product"><select className={field} value={handle} onChange={(e) => setHandle(e.target.value)}>{products.map((p) => <option key={p.handle} value={p.handle}>{p.title} ({gbp(p.pricePence)}){p.costKnown ? "" : " – cost unknown"}</option>)}</select></Field>
        <Field label="Quantity"><input className={field} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
      </div>
      <button className={btn("primary", "md") + " justify-self-start"} onClick={run}>Test this offer</button>
      {err && <p role="alert" className="text-meta text-gold">{err}</p>}
      {res && <div role="status" className="border-t border-line pt-6"><p className={`text-[1.4rem] font-medium ${res.verdict.ok ? "text-white" : "text-gold"}`}>{res.verdict.ok ? "Safe to offer" : "Blocked"}</p>
        <div className="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Basket" value={gbp(res.verdict.subtotalPence)} /><Stat label="Customer pays" value={gbp(res.verdict.paidPence)} /><Stat label="Contribution" value={res.verdict.contributionPence === null ? "Unknown" : gbp(res.verdict.contributionPence)} /><Stat label="Margin" value={res.verdict.marginPct === null ? "Unknown" : `${res.verdict.marginPct}%`} /></div>
        {res.maxSafeDiscountPence !== null && <p className="mt-4 text-meta text-silver">Largest safe fixed discount on this basket: <strong className="text-white">{gbp(res.maxSafeDiscountPence)}</strong></p>}
        <ul className="mt-4 grid gap-1 text-meta text-gold">{res.verdict.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>}
    </div>
  );
}

function Referrals({ token, data, reload }: { token: string; data: Hub["referrals"]; reload: () => void }) {
  const [c, setC] = useState(data.config); const [msg, setMsg] = useState("");
  const num = (k: keyof typeof c, label: string, pound = false) => <Field label={label}><input className={field} inputMode="decimal" value={pound ? String((c[k] as number) / 100) : String(c[k])} onChange={(e) => setC({ ...c, [k]: Math.round((Number(e.target.value) || 0) * (pound ? 100 : 1)) })} /></Field>;
  const save = async () => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/growth-hub", { method: "POST", body: { op: "save_referrals", config: c } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  const decide = async (id: string, decision: string) => { const r = await adminFetch(token, "/api/admin/growth-hub", { method: "POST", body: { op: "reward_decide", id, decision } }); setMsg(r.ok ? "Done." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  return (
    <div className="grid gap-12">
      <section className="grid max-w-2xl gap-6">
        <p className="text-meta text-silver">Customers get a personal link after their order. A friend gets money off a first order; the referrer is credited only after the refund window, and only if you approve it below. Stripe enforces first-time customer, minimum order and the redemption cap. The programme can only go live if a product with a recorded cost keeps its margin after both amounts.</p>
        <div className="grid gap-4 sm:grid-cols-2">{num("friendOffPence", "Friend gets (£ off)", true)}{num("referrerCreditPence", "Referrer credit (£)", true)}{num("minOrderPence", "Minimum first order (£)", true)}{num("refundWindowDays", "Refund window (days)")}{num("maxRewardsPerReferrer", "Maximum friends per referrer")}</div>
        <label className="flex items-center gap-3 text-meta text-silver"><input type="checkbox" checked={c.enabled} onChange={(e) => setC({ ...c, enabled: e.target.checked })} /> Switch on</label>
        <label className="flex items-center gap-3 text-meta text-silver"><input type="checkbox" checked={c.approved} onChange={(e) => setC({ ...c, approved: e.target.checked })} /> I approve this incentive</label>
        <div className="flex items-center gap-4"><button className={btn("primary", "md")} onClick={save}>Save</button><span role="status" className="text-meta text-silver">{msg}</span></div>
        <p className="text-fine text-ash">{data.codes} personal codes issued.</p>
      </section>
      <section><h2 className="t-h3 text-white">Rewards to decide</h2>
        {data.rewards.length ? <Table head={["Friend", "Code", "Friend got", "Referrer credit", "Status", ""]}>{data.rewards.map((r) => <tr key={r.id}><Td>{r.friend_email}</Td><Td className="font-mono">{r.code}</Td><Td>{gbp(r.friend_discount_pence)}</Td><Td>{gbp(r.referrer_credit_pence)}</Td><Td>{r.status}</Td><Td>{(r.status === "pending" || r.status === "qualified") && <span className="flex gap-2"><button className={btn("outline", "md")} onClick={() => decide(r.id, "approved")}>Approve</button><button className={btn("outline", "md")} onClick={() => decide(r.id, "rejected")}>Reject</button></span>}</Td></tr>)}</Table> : <Empty>No referral orders yet.</Empty>}
        <p className="mt-3 text-fine text-ash">Approve only after the refund window has passed and the order was not refunded. Approving records your decision; paying or crediting the referrer is a manual step.</p></section>
    </div>
  );
}

function Journeys({ token, cfg, reload }: { token: string; cfg: Hub["journeys"]; reload: () => void }) {
  const [c, setC] = useState(cfg); const [msg, setMsg] = useState("");
  const L: [string, string, string][] = [["welcome", "Welcome", "After someone confirms their email."], ["post_purchase", "After a purchase", "A review request about 12 days after a paid order, then a thank-you note."], ["winback", "Win-back", "Once, to subscribers who have been quiet for around four months."]];
  const save = async () => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/growth-hub", { method: "POST", body: { op: "save_journeys", config: c } }); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  return (
    <div className="grid max-w-2xl gap-8">
      <p className="text-meta text-silver">Journeys never send on their own. Each due step becomes a proposal in <strong className="text-white">Approvals</strong>; only approved emails are sent. People who unsubscribed, bounced or have not confirmed are never proposed, and nobody is emailed more than the limits below. Email designs, previews and test sends are in the <Link href="/admin/emails" className="underline">Email studio</Link>.</p>
      <ul className="border-t border-line">{L.map(([k, label, d]) => <li key={k} className="grid gap-2 border-b border-line py-5 sm:grid-cols-[1fr_12rem] sm:items-center"><span><span className="block text-row text-white">{label}</span><span className="text-meta text-silver">{d}</span></span>
        <select aria-label={label} className={field} value={String(c[k])} onChange={(e) => setC({ ...c, [k]: e.target.value })}><option value="off">Off</option><option value="propose">Prepare for my approval</option></select></li>)}</ul>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Minimum days between emails"><input className={field} inputMode="numeric" value={String(c.minGapDays)} onChange={(e) => setC({ ...c, minGapDays: Number(e.target.value) || 0 })} /></Field><Field label="Maximum emails per week"><input className={field} inputMode="numeric" value={String(c.maxPerWeek)} onChange={(e) => setC({ ...c, maxPerWeek: Number(e.target.value) || 1 })} /></Field></div>
      <div className="flex items-center gap-4"><button className={btn("primary", "md")} onClick={save}>Save</button><span role="status" className="text-meta text-silver">{msg}</span></div>
    </div>
  );
}

function Partners({ token, rows, reload }: { token: string; rows: Partner[]; reload: () => void }) {
  const [msg, setMsg] = useState(""); const [open, setOpen] = useState<string | null>(null);
  const [f, setF] = useState({ model: "percent", pct: "10", fixed: "0", share: "25", discount: "", payout: "", paidOn: new Date().toISOString().slice(0, 10) });
  const post = async (body: unknown, ok: string) => { setMsg("Working…"); const r = await adminFetch(token, "/api/admin/growth-hub", { method: "POST", body }); setMsg(r.ok ? ok : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  return (
    <div className="grid gap-8">
      <p className="text-meta text-silver">Commission is calculated from real orders after refunds, only once an order is past its refund window, never where a product cost is unknown, and never so high that Yaqeen keeps less than £5 on an order. Add partners and set status on the <button className="underline" onClick={() => { history.replaceState(null, "", "#calendar"); location.reload(); }}>Content calendar and creators</button> tab. <span role="status">{msg}</span></p>
      {rows.length ? <Table head={["Partner", "Terms", "Orders", "Net sales", "Payable", "Waiting", "Paid", "Owed now", ""]}>{rows.map((p) => (
        <tr key={p.code}><Td><span className="text-white">{p.name}</span><span className="block text-fine text-ash">{p.code} · {p.status}{p.discount_code ? ` · ${p.discount_code}` : ""}</span></Td>
          <Td>{p.terms.model === "fixed" ? `${gbp(p.terms.fixedPence)} per order` : p.terms.model === "percent" ? `${p.terms.percentBps / 100}% of net sales` : `${p.terms.shareOfContributionBps / 100}% of contribution`}</Td>
          <Td>{p.orders}</Td><Td>{money(p.netSalesPence)}</Td><Td>{money(p.statement.payablePence)}</Td><Td>{money(p.statement.pendingPence)}{p.statement.ordersWithUnknownCost > 0 && <span className="block text-fine text-gold">{p.statement.ordersWithUnknownCost} order(s) cost unknown</span>}</Td><Td>{money(p.paidPence)}</Td><Td className="text-white">{money(p.owedPence)}</Td>
          <Td><button className={btn("outline", "md")} onClick={() => setOpen(open === p.code ? null : p.code)}>{open === p.code ? "Close" : "Manage"}</button></Td></tr>))}</Table> : <Empty>No partners yet. Add one on the Content calendar and creators tab.</Empty>}
      {open && <div className="grid max-w-2xl gap-4 border-t border-line pt-6"><h3 className="text-row text-white">Terms for {open}</h3>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Model"><select className={field} value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })}><option value="percent">Percentage of net sales</option><option value="contribution">Share of contribution profit</option><option value="fixed">Fixed amount per order</option></select></Field>
          {f.model === "percent" && <Field label="Percent of net sales"><input className={field} value={f.pct} onChange={(e) => setF({ ...f, pct: e.target.value })} /></Field>}
          {f.model === "contribution" && <Field label="Share of contribution (%)"><input className={field} value={f.share} onChange={(e) => setF({ ...f, share: e.target.value })} /></Field>}
          {f.model === "fixed" && <Field label="Amount per order (£)"><input className={field} value={f.fixed} onChange={(e) => setF({ ...f, fixed: e.target.value })} /></Field>}
          <Field label="Discount code (optional)" hint="Create the matching code in Stripe; it is recorded here for reference."><input className={field} value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} /></Field></div>
        <button className={btn("primary", "md") + " justify-self-start"} onClick={() => post({ op: "partner_terms", code: open, model: f.model, commissionBps: Math.round(Number(f.pct) * 100), fixedPence: Math.round(Number(f.fixed) * 100), shareBps: Math.round(Number(f.share) * 100), discountCode: f.discount }, "Terms saved.")}>Save terms</button>
        <h3 className="mt-4 text-row text-white">Record a payout you have made</h3>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Amount (£)"><input className={field} inputMode="decimal" value={f.payout} onChange={(e) => setF({ ...f, payout: e.target.value })} /></Field><Field label="Paid on"><input type="date" className={field} value={f.paidOn} onChange={(e) => setF({ ...f, paidOn: e.target.value })} /></Field></div>
        <button className={btn("outline", "md") + " justify-self-start"} onClick={() => post({ op: "record_payout", code: open, amountPence: Math.round(Number(f.payout) * 100), paidOn: f.paidOn }, "Payout recorded.")}>Record payout</button>
        <p className="text-fine text-ash">This only records a payment you have already made yourself. It cannot exceed what is payable now.</p></div>}
    </div>
  );
}
