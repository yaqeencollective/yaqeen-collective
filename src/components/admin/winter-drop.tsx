"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";

type Counts = Record<string, number>;
type Entry = { id: string; created_at: string; first_name: string | null; email: string; phone: string | null; height_cm: number | null; size: string | null; colour: string | null; chest_cm: number | null; consent: boolean; status: string; source: string | null; ref_code: string | null; retention_until: string | null };
type Data = {
  campaign: { key: string; title: string; public: boolean; registrationOpen: boolean; redemptionEnabled: boolean; earlyAccessPence: number | null; plannedStandardPence: number | null; retentionMonths: number };
  forecast: { registrations: number; unique: number; withMarketingConsent: number; byColour: Counts; bySize: Counts; byHeight: Counts; bySource: Counts; byUtmCampaign: Counts; byReferral: Counts; grid: Record<string, Counts>; scenarios: { pct: number; total: number; units: Record<string, Counts> }[] };
  conversion: { registrations: number; boughtLater: number; ratePct: number | null; redeemedOrders: number; redeemedRevenuePence: number; matchedRevenuePence: number };
  retentionDue: number; entries: Entry[];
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
            <p>Free, non-binding waiting list for the heavyweight hooded Moroccan djellaba. Planned early access {data.campaign.earlyAccessPence ? gbp(data.campaign.earlyAccessPence) : "price not set"}, planned standard {data.campaign.plannedStandardPence ? gbp(data.campaign.plannedStandardPence) : "price not set"} (plans, not a former price). Collection is closed until the customer-data switch is on; the page is hidden from the public until you set it public in <code>data/campaigns.json</code>. No email is sent automatically; invitations are drafts for your approval.</p>
            <p className="mt-3">Status: page {data.campaign.public ? "public" : "hidden"}, registration {data.campaign.registrationOpen ? "configured open" : "closed"}, early access purchases {data.campaign.redemptionEnabled ? "ON" : "OFF (stays off until live Stripe, counted stock and a verified delivery timeline)"}.</p>
            <p role="status" className="mt-3 min-h-6 text-white">{msg}</p>
          </section>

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
                    <tr key={e.id} className="border-t border-line align-top"><td className="py-2 pr-3 text-white">{e.first_name}</td><td className="pr-3 text-white">{e.email}</td><td className="pr-3">{e.colour}</td><td className="pr-3">{e.size}</td><td className="pr-3">{e.height_cm ? `${e.height_cm} cm` : ""}</td><td className="pr-3">{e.consent ? "marketing yes" : "no"}</td><td className="pr-3">{e.source}{e.ref_code ? ` / ${e.ref_code}` : ""}</td><td className="pr-3">{e.status}</td>
                      <td className="py-2"><div className="flex flex-wrap gap-2">
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "draft_invite", id: e.id }, "Draft created for your approval; nothing was sent.")}>Draft email</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void history(e.id)}>{open === e.id ? "Hide history" : "History"}</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "unsubscribe", id: e.id }, "Marked unsubscribed.")}>Unsubscribe</button>
                        <button type="button" className={btn("outline", "sm")} onClick={() => void act({ action: "erase", id: e.id }, "Erased.", "Erase this person's details permanently?")}>Erase</button></div></td></tr>
                    {open === e.id && <tr key={`${e.id}-h`}><td colSpan={9} className="pb-4"><ul className="space-y-1 text-meta text-silver">{events.length ? events.map((v, i) => <li key={i}>{new Date(v.created_at).toLocaleString("en-GB")}: {v.kind.replace(/_/g, " ")}{v.note ? `, ${v.note}` : ""}{v.actor ? ` (${v.actor})` : ""}</li>) : <li>No history.</li>}</ul>{e.phone && <p className="mt-2 text-meta text-ash">Phone on file: {e.phone}{e.chest_cm ? `. Chest ${e.chest_cm} cm.` : ""}</p>}</td></tr>}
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

export function WinterDropApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <WinterDropScreen token={token} />}</AdminScreen>;
}
