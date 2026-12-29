"use client";

import { useState } from "react";
import { supplierPlan } from "@/lib/campaign";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { PurchasingPlanPanel, SizeGuideEditor } from "./winter-guide-admin";
import type { SizeGuide } from "@/lib/size-guide";
import type { InventoryPlan, PlanRow } from "@/lib/winter-inventory";

type Counts = Record<string, number>;
type Entry = { id: string; created_at: string; first_name: string | null; email: string; height_cm: number | null; size: string | null; colour: string | null; second_colour: string | null; consent: boolean; consent_version: string | null; status: string; source: string | null; ref_code: string | null; retention_until: string | null };
type Data = {
  campaign: { key: string; title: string; public: boolean; registrationOpen: boolean; redemptionEnabled: boolean; redemptionOpen: boolean; state: string; stateLabel: string; showPrices?: boolean; preorderPence: number | null; earlyAccessPence: number | null; standardPence: number | null; startsAt: string | null; endsAt: string | null; earlyAccessDays: number; allocationUnits: number | null; perCustomerLimit: number; countdownAt: string | null; datesConfirmed: boolean; retentionMonths: number; registrantDiscountEnabled?: boolean; registrantDiscountPence?: number };
  forecast: { intent?: { definite: number; maybe: number; wait: number; unanswered: number }; strongGrid?: Record<string, Counts>; registrations: number; unique: number; withMarketingConsent: number; byColour: Counts; bySize: Counts; byHeight: Counts; bySource: Counts; byUtmCampaign: Counts; byReferral: Counts; grid: Record<string, Counts>; scenarios: { pct: number; total: number; units: Record<string, Counts> }[] };
  conversion: { registrations: number; boughtLater: number; ratePct: number | null; redeemedOrders: number; redeemedRevenuePence: number; matchedRevenuePence: number };
  registrantCodes?: { enabled: boolean; pence: number; issued: number; redeemed: number; outstanding: number; conversionPct: number | null; revenuePence: number; savingPence: number };
  retentionDue: number; entries: Entry[];
  sizeGuide?: SizeGuide; plan?: { config: InventoryPlan; rows: PlanRow[]; supplierCsv: string };
};
const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
const Tally = ({ title, c }: { title: string; c: Counts }) => (
  <div><h3 className="text-meta font-medium text-white">{title}</h3>
    {Object.keys(c).length ? <ul className="mt-2 space-y-1 text-meta text-silver">{Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k} className="flex justify-between gap-6"><span>{k}</span><span className="tabular text-white">{v}</span></li>)}</ul> : <p className="mt-2 text-meta text-ash">None yet.</p>}</div>
);

export function WinterDropScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/winter-drop");
  const [msg, setMsg] = useState(""); const [open, setOpen] = useState<string | null>(null);
  const [events, setEvents] = useState<{ kind: string; note: string | null; actor: string | null; created_at: string }[]>([]);

  async function act(body: Record<string, unknown>, ok: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setMsg("Working…");
    const r = await adminFetch<{ blockers?: string[]; holds?: string[]; withLink?: boolean; erased?: number; ok?: boolean }>(token, "/api/admin/winter-drop", { method: "POST", body: { campaign: "winter-drop", ...body } });
    setMsg(r.ok ? (r.data.ok === false ? `Not created: ${r.data.blockers?.join(" ")}` : `${ok}${r.data.withLink === false ? " (no private link yet: redemption is switched off)" : ""}${r.data.holds?.length ? ` Check: ${r.data.holds.join(" ")}` : ""}${typeof r.data.erased === "number" ? ` ${r.data.erased} erased.` : ""}`) : r.data.error ?? "Could not complete.");
    if (r.ok) await reload();
  }
  async function download(kind: "planning" | "full") {
    if (kind === "full" && !window.confirm("This downloads personal details (names, emails, phones, heights). It is logged. Continue?")) return;
    const res = await fetch(`/api/admin/winter-drop?export=${kind}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { setMsg("Export failed."); return; }
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement("a"), { href: url, download: kind === "planning" ? "winter-drop-order-planning.csv" : "winter-drop-registrations.csv" }).click(); URL.revokeObjectURL(url);
    setMsg("Downloaded.");
  }
  async function history(id: string) {
    if (open === id) { setOpen(null); return; }
    const r = await adminFetch<{ events: typeof events }>(token, `/api/admin/winter-drop?id=${id}`);
    setEvents(r.ok ? r.data.events : []); setOpen(id);
  }

  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid gap-12">
          <section className="max-w-3xl text-meta text-silver">
            <p>Free interest list for the Moroccan hooded djellaba (public name: The Winter Collection). The public page shows <strong className="text-white">no price, discount, delivery date or stock figure</strong>. Prices, dates, allocation and the launch state below are private and change without a deployment. Collection is closed until the customer-data switch is on and the page is made public. No email is sent automatically; invitations are drafts for your approval.</p>
            <p className="mt-3">Now: page {data.campaign.public ? "public" : "hidden"}, launch state <span className="text-white">{data.campaign.stateLabel}</span>, early access purchases {data.campaign.redemptionOpen ? "ON" : "OFF"}.</p>
            <p role="status" className="mt-3 min-h-6 text-white">{msg}</p>
          </section>
          {data.registrantCodes && (
            <section aria-label="Registration reward" className="max-w-3xl">
              <h2 className="t-sub">Registration reward ({data.registrantCodes.enabled ? "on" : "off"})</h2>
              <p className="mt-2 text-meta text-silver">Free registration gives each person a personal single-use {gbp(data.registrantCodes.pence)} code for the standard price. It never applies to pre-order pricing and does not expire.</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2 text-meta sm:grid-cols-3">
                {([["Codes issued", String(data.registrantCodes.issued)], ["Redeemed", String(data.registrantCodes.redeemed)], ["Still open", String(data.registrantCodes.outstanding)], ["Conversion", data.registrantCodes.conversionPct === null ? "n/a" : `${data.registrantCodes.conversionPct}%`], ["Revenue from code orders", gbp(data.registrantCodes.revenuePence)], ["Total saved by customers", gbp(data.registrantCodes.savingPence)]] as const).map(([k, v]) => <div key={k}><dt className="text-silver">{k}</dt><dd className="tabular text-white">{v}</dd></div>)}
              </dl>
            </section>
          )}

          <LaunchSettings c={data.campaign} token={token} onSaved={reload} setMsg={setMsg} />
          {data.sizeGuide && <SizeGuideEditor guide={data.sizeGuide} token={token} onSaved={reload} />}
          {data.plan && <PurchasingPlanPanel plan={data.plan} token={token} onSaved={reload} />}

          <section aria-label="Totals" className="grid gap-6 sm:grid-cols-4">
            {[["Registrations", data.forecast.registrations], ["Unique people", data.forecast.unique], ["Marketing consent", data.forecast.withMarketingConsent], ["Retention due", data.retentionDue]].map(([k, v]) => <div key={String(k)}><p className="text-meta text-silver">{k}</p><p className="t-sub tabular text-white">{v}</p></div>)}
          </section>

          <section aria-label="Conversion and revenue" className="max-w-3xl">
            <h2 className="t-sub">Conversion and revenue</h2>
            <dl className="mt-4 grid gap-3 text-meta sm:grid-cols-2">
              <div className="flex justify-between gap-6"><dt className="text-silver">Registrants who later bought the product (matched by email)</dt><dd className="tabular text-white">{data.conversion.boughtLater}{data.conversion.ratePct !== null ? ` (${data.conversion.ratePct}%)` : ""}</dd></div>
              <div className="flex justify-between gap-6"><dt className="text-silver">Early access orders redeemed</dt><dd className="tabular text-white">{data.conversion.redeemedOrders}</dd></div>
              <div className="flex justify-between gap-6"><dt className="text-silver">Revenue from early access links (net of refunds)</dt><dd className="tabular text-white">{gbp(data.conversion.redeemedRevenuePence)}</dd></div>
              <div className="flex justify-between gap-6"><dt className="text-silver">Revenue from registrants matched by email</dt><dd className="tabular text-white">{gbp(data.conversion.matchedRevenuePence)}</dd></div>
            </dl>
            <p className="mt-3 text-meta text-ash">Revenue is turnover, not profit. Test orders are excluded. Email matching is an attribution estimate, not proof the waitlist caused the sale.</p>
          </section>

          <section aria-label="Strength of interest" className="max-w-4xl">
            <h2 className="t-sub">Strength of interest</h2>
            <p className="mt-2 text-meta text-silver">Four different things, kept apart. Only the last two involve money, and neither exists yet because payments are off.</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5 md:grid-cols-4">
              <div className="border-t border-line pt-3"><dt className="text-meta text-silver">General interest</dt><dd className="tabular mt-1 text-[1.5rem] text-white">{data.forecast.unique}</dd><p className="text-fine text-ash">Registered on the list</p></div>
              <div className="border-t border-line pt-3"><dt className="text-meta text-silver">Strong intent</dt><dd className="tabular mt-1 text-[1.5rem] text-white">{data.forecast.intent?.definite ?? 0}</dd><p className="text-fine text-ash">{data.forecast.intent ? `Said yes, definitely. Maybe ${data.forecast.intent.maybe}, prefer to wait ${data.forecast.intent.wait}, not asked or no answer ${data.forecast.intent.unanswered}` : "No answers yet"}</p></div>
              <div className="border-t border-line pt-3"><dt className="text-meta text-silver">Paid pre-orders</dt><dd className="tabular mt-1 text-[1.5rem] text-white">0</dd><p className="text-fine text-ash">Payments are off</p></div>
              <div className="border-t border-line pt-3"><dt className="text-meta text-silver">Confirmed sales</dt><dd className="tabular mt-1 text-[1.5rem] text-white">{data.conversion.redeemedOrders}</dd><p className="text-fine text-ash">Paid orders from early access links</p></div>
            </dl>
          </section>

          <section aria-label="Demand" className="grid gap-8 sm:grid-cols-3">
            <h2 className="t-sub sm:col-span-3">Demand</h2>
            <Tally title="By colour" c={data.forecast.byColour} /><Tally title="By size" c={data.forecast.bySize} /><Tally title="By height" c={data.forecast.byHeight} />
            <Tally title="By source" c={data.forecast.bySource} /><Tally title="By UTM campaign" c={data.forecast.byUtmCampaign} /><Tally title="By referral code" c={data.forecast.byReferral} />
          </section>

          <section aria-label="Estimated inventory" className="max-w-4xl">
            <h2 className="t-sub">Estimated inventory requirement</h2>
            <p className="mt-2 text-meta text-silver">Scenarios, not predictions: units to buy if this share of registrants end up buying, rounded up per colour and size. Registrations by colour and size are shown first. Your £140 djellaba allocation and real landed costs decide what is affordable.</p>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-meta"><thead><tr className="text-left text-silver"><th className="py-2 pr-4">Colour</th>{Object.keys(Object.values(data.forecast.grid)[0] ?? {}).map((s) => <th key={s} className="py-2 pr-3 tabular">{s}</th>)}</tr></thead>
              <tbody>{Object.entries(data.forecast.grid).map(([col, m]) => <tr key={col} className="border-t border-line"><td className="py-2 pr-4 text-white">{col}</td>{Object.values(m).map((n, i) => <td key={i} className="py-2 pr-3 tabular text-white">{n}</td>)}</tr>)}</tbody></table></div>
            <ul className="mt-4 space-y-1 text-meta text-silver">{data.forecast.scenarios.map((s) => <li key={s.pct}>If {s.pct}% buy: <span className="tabular text-white">{s.total}</span> units in total.</li>)}</ul>
            <SupplierPlan grid={data.forecast.grid} strongGrid={data.forecast.strongGrid} />
            <div className="mt-4 flex flex-wrap gap-3"><button type="button" className={btn("outline", "sm")} onClick={() => void download("planning")}>Download order planning (no personal data)</button><button type="button" className={btn("outline", "sm")} onClick={() => void download("full")}>Download registrations (personal data, logged)</button></div>
          </section>

          <section aria-label="Retention" className="max-w-3xl">
            <h2 className="t-sub">Retention and deletion</h2>
            <p className="mt-2 text-meta text-silver">Details are kept for {data.campaign.retentionMonths} months from registration, then erased (personal fields are blanked; the history of what happened stays without personal data). This period is a proposal to confirm in the privacy notice. {data.retentionDue} registration{data.retentionDue === 1 ? "" : "s"} due now.</p>
            <button type="button" disabled={!data.retentionDue} className={btn("outline", "sm", "mt-3")} onClick={() => void act({ action: "purge_due" }, "Retention erase done.", "Erase every registration past its retention date? This blanks their personal details permanently.")}>Erase registrations past retention</button>
          </section>

          <section aria-label="Registrations">
            <h2 className="t-sub">Registrations</h2>
            {data.entries.length === 0 ? <Empty>No registrations yet. Collection stays closed until the privacy and legal requirements are met.</Empty> : (
              <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[56rem] text-meta"><thead><tr className="text-left text-silver"><th className="py-2 pr-3">Name</th><th className="pr-3">Email</th><th className="pr-3">Colour</th><th className="pr-3">Size</th><th className="pr-3">Height</th><th className="pr-3">Consent</th><th className="pr-3">Source</th><th className="pr-3">Status</th><th /></tr></thead>
                <tbody>{data.entries.map((e) => (
                  <>
                    <tr key={e.id} className="border-t border-line align-top"><td className="py-2 pr-3 text-white">{e.first_name}</td><td className="pr-3 text-white">{e.email}</td><td className="pr-3">{e.colour}{e.second_colour ? ` / ${e.second_colour}` : ""}</td><td className="pr-3">{e.size}</td><td className="pr-3">{e.height_cm ? `${e.height_cm} cm` : ""}</td><td className="pr-3">{e.consent ? `marketing yes (v${e.consent_version ?? "?"})` : "no"}</td><td className="pr-3">{e.source}{e.ref_code ? ` / ${e.ref_code}` : ""}</td><td className="pr-3">{e.status}</td>
                      <td className="py-2"><div className="flex flex-wrap gap-2">
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "draft_invite", id: e.id }, "Draft created for your approval; nothing was sent.")}>Draft email</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void history(e.id)}>{open === e.id ? "Hide history" : "History"}</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "unsubscribe", id: e.id }, "Marked unsubscribed.")}>Unsubscribe</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "erase", id: e.id }, "Erased.", "Erase this person's details permanently?")}>Erase</button></div></td></tr>
                    {open === e.id && <tr key={`${e.id}-h`}><td colSpan={9} className="pb-4"><ul className="space-y-1 text-meta text-silver">{events.length ? events.map((v, i) => <li key={i}>{new Date(v.created_at).toLocaleString("en-GB")}: {v.kind.replace(/_/g, " ")}{v.note ? `, ${v.note}` : ""}{v.actor ? ` (${v.actor})` : ""}</li>) : <li>No history.</li>}</ul></td></tr>}
                  </>
                ))}</tbody></table></div>
            )}
            <p className="mt-4 max-w-3xl text-meta text-ash">&ldquo;Draft email&rdquo; creates a hash-bound approval in Sales and sourcing (Outreach). You approve it, create the Gmail draft and send it yourself. Nothing sends automatically.</p>
          </section>
        </div>
      )}
    </Async>
  );
}

const STATES: [string, string][] = [["coming_soon", "Coming soon"], ["register_interest", "Register interest"], ["exclusive_preorder", "Exclusive pre-orders"], ["public", "Public purchasing"]];
const inp = "h-11 w-full rounded-full border border-line-strong bg-transparent px-4 text-[16px] text-white focus:border-white";
function LaunchSettings({ c, token, onSaved, setMsg }: { c: Data["campaign"]; token: string; onSaved: () => void; setMsg: (m: string) => void }) {
  const pounds = (p: number | null) => (p === null ? "" : (p / 100).toFixed(2));
  const [f, setF] = useState({ state: c.state, public: c.public, showPrices: c.showPrices === true, registrationOpen: c.registrationOpen, redemptionEnabled: c.redemptionEnabled, pre: pounds(c.preorderPence), early: pounds(c.earlyAccessPence), standard: pounds(c.standardPence), startsAt: c.startsAt?.slice(0, 10) ?? "", endsAt: c.endsAt?.slice(0, 10) ?? "", days: String(c.earlyAccessDays), alloc: c.allocationUnits === null ? "" : String(c.allocationUnits), limit: String(c.perCustomerLimit), countdownAt: c.countdownAt?.slice(0, 10) ?? "", datesConfirmed: c.datesConfirmed, codesOn: c.registrantDiscountEnabled !== false, codePounds: pounds(c.registrantDiscountPence ?? 500) });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const toP = (v: string) => (v.trim() === "" ? null : Math.round(Number(v) * 100));
    setMsg("Saving…");
    const r = await adminFetch(token, "/api/admin/winter-drop", { method: "PUT", body: { campaign: c.key, settings: { state: f.state, public: f.public, showPrices: f.showPrices, registrationOpen: f.registrationOpen, redemptionEnabled: f.redemptionEnabled, preorderPence: toP(f.pre), earlyAccessPence: toP(f.early), standardPence: toP(f.standard), startsAt: f.startsAt || null, endsAt: f.endsAt || null, earlyAccessDays: Number(f.days), allocationUnits: f.alloc === "" ? null : Number(f.alloc), perCustomerLimit: Number(f.limit), countdownAt: f.countdownAt || null, datesConfirmed: f.datesConfirmed, registrantDiscountEnabled: f.codesOn, registrantDiscountPence: toP(f.codePounds) } } });
    setMsg(r.ok ? "Launch settings saved. They apply immediately; nothing was sent." : r.data.error ?? "Could not save."); if (r.ok) onSaved();
  }
  return (
    <form onSubmit={save} className="grid max-w-3xl gap-5" aria-label="Launch settings">
      <h2 className="t-sub">Launch settings (private)</h2>
      <label className="grid gap-2 text-meta text-silver">Launch state<select value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} className={inp}>{STATES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={f.showPrices} onChange={(e) => setF({ ...f, showPrices: e.target.checked })} />Show the three prices on the public page (only when you are ready to publish them)</label>
        <label className="grid gap-2 text-meta text-silver">Pre-order price, £ (pay upfront; private and provisional; shown only in the optional question after registering)<input inputMode="decimal" value={f.pre} onChange={(e) => setF({ ...f, pre: e.target.value })} className={inp} placeholder="e.g. 44.99" /></label>
        <label className="grid gap-2 text-meta text-silver">Waiting-list early access price, £ (private; not final until you approve it)<input inputMode="decimal" value={f.early} onChange={(e) => setF({ ...f, early: e.target.value })} className={inp} placeholder="e.g. 49.99" /></label>
        <label className="grid gap-2 text-meta text-silver">Standard retail price, £ (private)<input inputMode="decimal" value={f.standard} onChange={(e) => setF({ ...f, standard: e.target.value })} className={inp} placeholder="e.g. 54.99" /></label>
        <label className="grid gap-2 text-meta text-silver">Starts<input type="date" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} className={inp} /></label>
        <label className="grid gap-2 text-meta text-silver">Ends<input type="date" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} className={inp} /></label>
        <label className="grid gap-2 text-meta text-silver">Early access lasts (days)<input inputMode="numeric" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} className={inp} /></label>
        <label className="grid gap-2 text-meta text-silver">Early access allocation (units, empty = no limit)<input inputMode="numeric" value={f.alloc} onChange={(e) => setF({ ...f, alloc: e.target.value })} className={inp} /></label>
        <label className="grid gap-2 text-meta text-silver">Units per customer<input inputMode="numeric" value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} className={inp} /></label>
        <label className="grid gap-2 text-meta text-silver">Countdown date (shown only if confirmed)<input type="date" value={f.countdownAt} onChange={(e) => setF({ ...f, countdownAt: e.target.value })} className={inp} /></label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={f.datesConfirmed} onChange={(e) => setF({ ...f, datesConfirmed: e.target.checked })} />The dates above are genuinely confirmed (required for the public countdown)</label>
      <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={f.public} onChange={(e) => setF({ ...f, public: e.target.checked })} />Page is public (otherwise it answers 404 on the live site)</label>
      <label className="flex min-h-11 items-center gap-2 text-meta text-white"><input type="checkbox" checked={f.registrationOpen} onChange={(e) => setF({ ...f, registrationOpen: e.target.checked })} />Registration form is open (also needs the customer-data switch)</label>
      <label className="flex min-h-11 items-start gap-2 text-meta text-white"><input type="checkbox" className="mt-1" checked={f.redemptionEnabled} onChange={(e) => setF({ ...f, redemptionEnabled: e.target.checked })} /><span>Early access purchases ON (only valid in the Exclusive pre-orders state; leave OFF until live Stripe, counted stock, verified delivery and cancellation and refund information are ready, and you approve)</span></label>
      <label className="flex min-h-11 items-start gap-2 text-meta text-white"><input type="checkbox" className="mt-1" checked={f.codesOn} onChange={(e) => setF({ ...f, codesOn: e.target.checked })} /><span>Registration reward ON: every new free registration gets a personal single-use code, standard price only, never with pre-order pricing. Untick to stop issuing new codes (codes already issued keep working).</span></label>
      <label className="grid gap-1 text-meta text-silver">Reward value per code (£)<input className="min-h-11 w-32 rounded-none border border-white/20 bg-transparent px-3 text-white" inputMode="decimal" value={f.codePounds} onChange={(e) => setF({ ...f, codePounds: e.target.value })} /></label>
      <div><button type="submit" className={btn("primary", "sm")}>Save launch settings</button></div>
    </form>
  );
}

export function WinterDropApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <WinterDropScreen token={token} />}</AdminScreen>;
}

function SupplierPlan({ grid, strongGrid }: { grid: Record<string, Record<string, number>>; strongGrid?: Record<string, Record<string, number>> }) {
  const [v, setV] = useState({ conv: "30", buf: "10", moq: "", cost: "", budget: "140" });
  const num = (x: string) => (x.trim() === "" || Number.isNaN(Number(x)) ? null : Number(x));
  const p = supplierPlan({ grid, strongGrid }, { conversionPct: num(v.conv) ?? 0, bufferPct: num(v.buf) ?? 10, moqPerColour: num(v.moq), unitCostPence: num(v.cost) === null ? null : Math.round(Number(v.cost) * 100), budgetPence: num(v.budget) === null ? null : Math.round(Number(v.budget) * 100) });
  const sizes = Object.keys(Object.values(grid)[0] ?? {});
  const f = (k: keyof typeof v, label: string, hint: string) => <label className="block text-meta text-silver">{label}<input inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={hint} className="mt-1 block w-full rounded-none border border-line bg-transparent px-3 py-2 text-ui text-white" /></label>;
  return (
    <div className="mt-8 border-t border-line pt-6" aria-label="Recommended supplier order quantities">
      <h3 className="t-sub">Recommended supplier order quantities</h3>
      <p className="mt-2 text-meta text-silver">A planning aid. A registration is not a sale, so you choose the share you expect to buy. Quantities are registrations x that share, plus a safety buffer, rounded up per colour and size. Enter the supplier unit cost and minimum order only when you have a real quote; nothing is assumed.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-5">{f("conv", "Expected buying share (%)", "30")}{f("buf", "Safety buffer (%)", "10")}{f("moq", "Supplier minimum per colour", "from quote")}{f("cost", "Unit cost (GBP)", "from quote")}{f("budget", "Budget (GBP)", "140")}</div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-meta"><thead><tr className="text-left text-silver"><th className="py-2 pr-4">Colour</th>{sizes.map((s) => <th key={s} className="py-2 pr-3">{s}</th>)}<th className="py-2 pr-3">Total</th></tr></thead>
        <tbody>{Object.keys(grid).map((col) => <tr key={col} className="border-t border-line"><td className="py-2 pr-4 text-white">{col}</td>{sizes.map((s) => <td key={s} className="py-2 pr-3 tabular text-white">{p.lines.find((l) => l.colour === col && l.size === s)?.units ?? 0}</td>)}<td className="py-2 pr-3 tabular text-white">{p.perColour[col] ?? 0}</td></tr>)}</tbody></table></div>
      <p className="mt-3 text-meta text-silver">Recommended in total: <span className="tabular text-white">{p.units}</span> units.{p.strongUnits !== null ? <> Firm floor, people who said "yes, definitely": <span className="tabular text-white">{p.strongUnits}</span>.</> : null}{p.costPence !== null ? <> Cost at that unit price: <span className="tabular text-white">£{(p.costPence / 100).toFixed(2)}</span>{p.withinBudget === false ? " (over your budget: reduce the buying share, or order fewer colours)" : p.withinBudget ? " (within budget)" : ""}.</> : " Add a real unit cost to see the cost."}</p>
    </div>
  );
}
