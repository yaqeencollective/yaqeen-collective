"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_SETTINGS, budgetOf, demandByProduct, giftPieceDemand, marginOf, planWarnings, popularGiftCombos, type LaunchItem } from "@/lib/launch";
import { btn } from "../ui/button";
import { AdminGate } from "./admin-gate";
import { adminFetch, type AdminEntry, type LaunchData } from "./api";
import { Field, Stat, Table, Td, field, money } from "./ui";
import { Purchasing } from "./launch-purchasing";
import { Gifting } from "./launch-gifts";
import { Availability } from "./launch-availability";

const TABS = [["overview", "Overview"], ["waitlist", "Waiting list"], ["purchasing", "Purchasing"], ["gifts", "Gift boxes"], ["availability", "Availability"]] as const;
type Tab = (typeof TABS)[number][0];

export function LaunchApp({ configured }: { configured: boolean }) {
  return <AdminGate configured={configured}>{(token, signOut) => <Loader token={token} signOut={signOut} />}</AdminGate>;
}

function Loader({ token, signOut }: { token: string; signOut: () => void }) {
  const [data, setData] = useState<LaunchData | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await adminFetch<LaunchData>(token, "/api/admin/launch");
    if (r.ok) { setData(r.data); setErr(""); } else setErr(r.data.error ?? "Could not load.");
  }, [token]);
  useEffect(() => {
    let live = true;
    adminFetch<LaunchData>(token, "/api/admin/launch").then((r) => { if (!live) return; if (r.ok) setData(r.data); else setErr(r.data.error ?? "Could not load."); });
    return () => { live = false; };
  }, [token]);
  if (err) return <div className="max-w-xl"><p role="alert" className="text-row text-white">{err}</p><button type="button" onClick={signOut} className={btn("outline", "sm", "mt-5")}>Sign out</button></div>;
  if (!data) return <p className="text-meta text-silver" role="status">Loading…</p>;
  return <Dashboard data={data} token={token} reload={load} signOut={signOut} />;
}

function Dashboard({ data, token, reload, signOut }: { data: LaunchData; token: string; reload: () => Promise<void>; signOut: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Launch sections" className="flex flex-wrap gap-2">
          {TABS.map(([k, label]) => (
            <button key={k} role="tab" id={`t-${k}`} aria-selected={tab === k} aria-controls={`p-${k}`} type="button" onClick={() => setTab(k)} className={`press min-h-11 rounded-full border px-4 text-meta font-medium transition-colors ${tab === k ? "border-white bg-white text-black" : "border-line-strong text-white hover:border-white"}`}>{label}</button>
          ))}
        </div>
        <button type="button" onClick={signOut} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Sign out</button>
      </div>
      <div role="tabpanel" id={`p-${tab}`} aria-labelledby={`t-${tab}`} className="mt-10">
        {tab === "overview" && <Overview data={data} />}
        {tab === "waitlist" && <Waitlist data={data} token={token} reload={reload} />}
        {tab === "purchasing" && <Purchasing data={data} token={token} reload={reload} />}
        {tab === "gifts" && <Gifting data={data} token={token} reload={reload} />}
        {tab === "availability" && <Availability data={data} token={token} reload={reload} />}
      </div>
    </div>
  );
}

const blank = (productHandle: string): LaunchItem => ({ productHandle, shippingPerUnitPence: 0, dutyPerUnitPence: 0, otherPerUnitPence: 0, plannedOrderQty: 0, incomingQty: 0, stage: "researching" });

function Overview({ data }: { data: LaunchData }) {
  const s = data.settings ?? DEFAULT_SETTINGS;
  const demand = useMemo(() => demandByProduct(data.entries, s), [data.entries, s]);
  const budget = useMemo(() => budgetOf(data.items, s), [data.items, s]);
  const combos = useMemo(() => popularGiftCombos(data.entries), [data.entries]);
  const pieces = useMemo(() => giftPieceDemand(data.entries), [data.entries]);
  const people = new Set(data.entries.filter((e) => e.status !== "removed").map((e) => e.email.toLowerCase())).size;
  const consent = data.entries.filter((e) => e.consent && e.status !== "removed").length;
  const titleOf = (h: string) => data.products.find((p) => p.handle === h)?.title ?? h;
  const itemOf = (h: string) => data.items.find((i) => i.productHandle === h);
  const pct = Math.min(100, Math.round((budget.totalPence / Math.max(1, budget.budgetPence)) * 100));
  const committedPct = Math.min(100, Math.round((budget.committedPence / Math.max(1, budget.budgetPence)) * 100));
  const launchHandles = [...new Set([...demand.map((d) => d.productHandle), ...data.items.map((i) => i.productHandle)])];

  return (
    <div className="space-y-14">
      <section aria-labelledby="o-budget">
        <h2 id="o-budget" className="t-sub">Budget</h2>
        <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Budget" value={money(budget.budgetPence)} />
          <Stat label="Committed (paid for)" value={money(budget.committedPence)} />
          <Stat label="Planned (not yet paid)" value={money(budget.plannedPence)} />
          <Stat label={budget.over ? "Over budget by" : "Remaining"} value={money(Math.abs(budget.remainingPence))} tone={budget.over ? "warn" : undefined} />
        </div>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${pct}% of budget used, ${committedPct}% committed`}>
          <div className="relative h-full" style={{ width: `${pct}%` }}><div className="absolute inset-0 rounded-full bg-white/40" /><div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: pct ? `${(committedPct / pct) * 100}%` : 0 }} /></div>
        </div>
        {budget.over && <p role="alert" className="mt-3 text-meta text-gold">The plan exceeds the budget. Reduce a quantity or drop an item before paying a supplier.</p>}
        {budget.unquoted.length > 0 && <p className="mt-3 text-meta text-silver">No supplier quote yet for {budget.unquoted.map(titleOf).join(", ")}, so the total above is a floor.</p>}
      </section>

      <section aria-labelledby="o-demand">
        <h2 id="o-demand" className="t-sub">Demand</h2>
        <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-3">
          <Stat label="Registrations" value={data.entries.filter((e) => e.status !== "removed").length} />
          <Stat label="People" value={people} />
          <Stat label="With marketing consent" value={consent} sub="Separate tick; interest never implies it." />
        </div>
        <p className="mt-6 max-w-2xl text-meta text-silver">Estimated units = people x {s.waitlistConversionPct}% (your assumed conversion rate, set in Purchasing). It is an assumption, not a forecast: check it against real launch results.</p>
      </section>

      <section aria-labelledby="o-products">
        <h2 id="o-products" className="t-sub">By product</h2>
        <div className="mt-6">
          {launchHandles.length === 0 ? <p className="text-meta text-silver">No registrations or launch items yet.</p> : (
            <Table caption="Demand, cost and margin by product" head={["Product", "Registered", "Est. units", "Planned", "Landed", "Retail", "Gross", "Contribution", "Stage"]}>
              {launchHandles.map((h) => {
                const d = demand.find((x) => x.productHandle === h);
                const it = itemOf(h) ?? blank(h);
                const m = marginOf(it, s);
                const warn = planWarnings(it, s);
                return (
                  <tr key={h}>
                    <Td><span className="font-medium text-white">{titleOf(h)}</span>{warn.map((w) => <span key={w} className="mt-1 block text-fine text-gold">{w}</span>)}</Td>
                    <Td className="tabular">{d?.registrations ?? 0}</Td>
                    <Td className="tabular">{d?.estimatedUnits ?? 0}</Td>
                    <Td className="tabular">{it.plannedOrderQty}</Td>
                    <Td className="tabular">{m ? money(m.landedPence) : "–"}</Td>
                    <Td className="tabular">{money(it.proposedRetailPence)}</Td>
                    <Td className="tabular">{m ? `${money(m.grossPence)} (${m.grossPct}%)` : "–"}</Td>
                    <Td className="tabular">{m ? `${money(m.contributionPence)} (${m.contributionPct}%)` : "–"}</Td>
                    <Td>{it.stage.replace(/_/g, " ")}</Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </div>
      </section>

      {demand.map((d) => (
        <section key={d.productHandle} aria-labelledby={`o-m-${d.productHandle}`}>
          <h2 id={`o-m-${d.productHandle}`} className="t-sub">{titleOf(d.productHandle)}: colours and sizes</h2>
          <div className="mt-6 grid gap-10 md:grid-cols-3">
            <Rank title="Colours" rows={d.colours} />
            <Rank title="Sizes" rows={d.sizes} />
            <Rank title="Colour and size" rows={d.matrix.slice(0, 8).map((m) => ({ label: `${m.colour}, ${m.size}`, count: m.count }))} />
          </div>
        </section>
      ))}

      <section aria-labelledby="o-gifts">
        <h2 id="o-gifts" className="t-sub">Gift boxes people ask for</h2>
        <div className="mt-6 grid gap-10 md:grid-cols-[1.6fr_1fr]">
          <div>
            {combos.length === 0 ? <p className="text-meta text-silver">No gift box registrations yet.</p> : (
              <ol className="divide-y divide-line border-y border-line">
                {combos.slice(0, 8).map((c) => (
                  <li key={c.boxId + c.pieces.join()} className="flex items-start justify-between gap-6 py-3.5 text-meta"><span className="text-white">{c.pieces.join(" · ")}<span className="mt-0.5 block text-fine text-ash">{c.boxId} box</span></span><span className="tabular text-silver">{c.count}</span></li>
                ))}
              </ol>
            )}
          </div>
          <Rank title="Pieces chosen in boxes" rows={pieces.slice(0, 8)} />
        </div>
      </section>
    </div>
  );
}

function Rank({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      <h3 className="text-meta font-medium text-white">{title}</h3>
      {rows.length === 0 ? <p className="mt-3 text-meta text-ash">None yet</p> : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className="text-meta">
              <div className="flex justify-between gap-4"><span className="min-w-0 truncate text-silver">{r.label}</span><span className="tabular text-white">{r.count}</span></div>
              <div className="mt-1 h-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-white/70" style={{ width: `${(r.count / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Waitlist({ data, token, reload }: { data: LaunchData; token: string; reload: () => Promise<void> }) {
  const [product, setProduct] = useState(""); const [kind, setKind] = useState(""); const [colour, setColour] = useState(""); const [size, setSize] = useState("");
  const [consent, setConsent] = useState(false); const [q, setQ] = useState(""); const [msg, setMsg] = useState("");
  const handles = [...new Set(data.entries.map((e) => e.productHandle).filter(Boolean))] as string[];
  const colours = [...new Set(data.entries.map((e) => e.colour).filter(Boolean))] as string[];
  const sizes = [...new Set(data.entries.map((e) => e.size).filter(Boolean))] as string[];
  const rows = data.entries.filter((e: AdminEntry) => (!product || e.productHandle === product) && (!kind || e.kind === kind) && (!colour || e.colour === colour) && (!size || e.size === size) && (!consent || e.consent) && (!q || e.email.toLowerCase().includes(q.toLowerCase())));

  async function exportCsv() {
    setMsg("Preparing…");
    const p = new URLSearchParams(); if (product) p.set("product", product); if (kind) p.set("kind", kind); if (colour) p.set("colour", colour); if (size) p.set("size", size); if (consent) p.set("consent", "yes");
    const res = await fetch(`/api/admin/waitlist?${p}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { setMsg("Export failed."); return; }
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: "waitlist.csv" }); a.click(); URL.revokeObjectURL(url);
    setMsg("Downloaded.");
  }
  async function setStatus(id: string, status: string) {
    const r = await adminFetch(token, "/api/admin/waitlist", { method: "PATCH", body: { id, status } });
    setMsg(r.ok ? "Updated." : r.data.error ?? "Could not update."); if (r.ok) await reload();
  }
  const sel = `${field} sm:w-auto`;
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Search email"><input value={q} onChange={(e) => setQ(e.target.value)} className={field} /></Field>
        <Field label="Product"><select value={product} onChange={(e) => setProduct(e.target.value)} className={sel}><option value="">All</option>{handles.map((h) => <option key={h} value={h}>{data.products.find((p) => p.handle === h)?.title ?? h}</option>)}</select></Field>
        <Field label="Type"><select value={kind} onChange={(e) => setKind(e.target.value)} className={sel}><option value="">All</option><option value="product">Product</option><option value="gift_box">Gift box</option></select></Field>
        <Field label="Colour"><select value={colour} onChange={(e) => setColour(e.target.value)} className={sel}><option value="">All</option>{colours.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Size"><select value={size} onChange={(e) => setSize(e.target.value)} className={sel}><option value="">All</option>{sizes.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <label className="flex min-h-11 items-end gap-3 pb-2.5 text-meta text-silver"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />Marketing consent only</label>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-meta text-silver" role="status">{rows.length} of {data.entries.length} registrations{msg ? ` · ${msg}` : ""}</p>
        <button type="button" onClick={exportCsv} className={btn("outline", "sm")}>Export CSV</button>
      </div>
      <div className="mt-4">
        <Table caption="Waiting list registrations" head={["Date", "Email", "Interest", "Colour", "Size", "Consent", "Status"]}>
          {rows.slice(0, 500).map((e) => (
            <tr key={e.id}>
              <Td className="whitespace-nowrap tabular text-silver">{e.createdAt?.slice(0, 10)}</Td>
              <Td className="break-all text-white">{e.email}</Td>
              <Td>{e.kind === "gift_box" ? <span title={e.gift?.items.map((i) => `${i.quantity} x ${i.title}`).join(", ")}>Gift box: {e.gift?.items.map((i) => i.title).join(", ")}</span> : e.productTitle ?? e.productHandle}</Td>
              <Td>{e.colour ?? "Any"}</Td><Td>{e.size ?? "Any"}</Td><Td>{e.consent ? "Yes" : "No"}</Td>
              <Td><select aria-label={`Status for ${e.email}`} value={e.status ?? "active"} onChange={(ev) => setStatus(e.id, ev.target.value)} className="h-9 rounded border border-line-strong bg-black px-2 text-meta text-white">{["active", "notified", "converted", "unsubscribed", "removed"].map((s) => <option key={s}>{s}</option>)}</select></Td>
            </tr>
          ))}
        </Table>
        {rows.length > 500 && <p className="mt-3 text-meta text-ash">Showing the first 500. Use the filters or export for the rest.</p>}
      </div>
    </div>
  );
}
