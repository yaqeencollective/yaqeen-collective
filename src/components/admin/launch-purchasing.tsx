"use client";

import { useState } from "react";
import { DEFAULT_SETTINGS, marginOf, planWarnings, type LaunchItem, type LaunchSettings, type LaunchStage } from "@/lib/launch";
import { adminFetch, type LaunchData } from "./api";
import { Field, Save, field, money, pounds, toInt, toPence } from "./ui";

const STAGES: LaunchStage[] = ["researching", "quoted", "sample_ordered", "approved", "ordered", "in_transit", "received", "dropped"];
type Props = { data: LaunchData; token: string; reload: () => Promise<void> };

export function Purchasing({ data, token, reload }: Props) {
  const settings: LaunchSettings = { ...(data.settings ?? DEFAULT_SETTINGS), vatRegistered: data.vatRegistered === true };
  const launchProducts = data.products.filter((p) => p.lifecycle !== "live" || p.preview || data.items.some((i) => i.productHandle === p.handle));
  return (
    <div className="space-y-14">
      <Settings settings={settings} saved={Boolean(data.settings)} token={token} reload={reload} />
      <section aria-labelledby="pu-items">
        <h2 id="pu-items" className="t-sub">Suppliers, quotes and costs</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Landed cost = unit cost + shipping + duty + other + any VAT you cannot reclaim, per unit (supplier and import VAT are real costs until the business is VAT-registered). Money fields are in pounds. Margins update as you type.</p>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {launchProducts.map((p) => <ItemForm key={p.handle} title={p.title} handle={p.handle} initial={data.items.find((i) => i.productHandle === p.handle)} settings={settings} token={token} reload={reload} />)}
        </div>
      </section>
    </div>
  );
}

function Settings({ settings, saved, token, reload }: { settings: LaunchSettings; saved: boolean; token: string; reload: () => Promise<void> }) {
  const [f, setF] = useState({ budget: pounds(settings.budgetPence), bps: String(settings.paymentFeeBps), fixed: pounds(settings.paymentFeeFixedPence), pack: pounds(settings.packagingPerOrderPence), post: pounds(settings.postagePerOrderPence), conv: String(settings.waitlistConversionPct) });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  async function save() {
    setBusy(true);
    const r = await adminFetch(token, "/api/admin/launch", { method: "PUT", body: { kind: "settings", value: { budgetPence: toPence(f.budget), paymentFeeBps: toInt(f.bps), paymentFeeFixedPence: toPence(f.fixed), packagingPerOrderPence: toPence(f.pack), postagePerOrderPence: toPence(f.post), waitlistConversionPct: toInt(f.conv) } } });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <section aria-labelledby="pu-settings">
      <h2 id="pu-settings" className="t-sub">Budget and assumptions</h2>
      {!saved && <p className="mt-2 max-w-2xl text-meta text-gold">These are starting assumptions, not your real figures. Replace the card fee, packaging, postage and conversion rate with real numbers before relying on the margins.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="Budget (£)"><input inputMode="decimal" value={f.budget} onChange={set("budget")} className={field} /></Field>
        <Field label="Card fee (basis points)" hint="150 = 1.5%"><input inputMode="numeric" value={f.bps} onChange={set("bps")} className={field} /></Field>
        <Field label="Card fee fixed (£)"><input inputMode="decimal" value={f.fixed} onChange={set("fixed")} className={field} /></Field>
        <Field label="Packaging per order (£)"><input inputMode="decimal" value={f.pack} onChange={set("pack")} className={field} /></Field>
        <Field label="Postage per order (£)" hint="What you pay, not what you charge"><input inputMode="decimal" value={f.post} onChange={set("post")} className={field} /></Field>
        <Field label="Waiting list to sale (%)" hint="Assumed"><input inputMode="numeric" value={f.conv} onChange={set("conv")} className={field} /></Field>
      </div>
      <div className="mt-5"><Save busy={busy} msg={msg} onClick={save} /></div>
    </section>
  );
}

function ItemForm({ title, handle, initial, settings, token, reload }: { title: string; handle: string; initial?: LaunchItem; settings: LaunchSettings; token: string; reload: () => Promise<void> }) {
  const i = initial;
  const [f, setF] = useState({
    supplierName: i?.supplierName ?? "", supplierContact: i?.supplierContact ?? "", supplierUrl: i?.supplierUrl ?? "", quoteNotes: i?.quoteNotes ?? "", quoteDate: i?.quoteDate ?? "",
    unit: pounds(i?.unitCostPence), ship: pounds(i?.shippingPerUnitPence ?? 0), duty: pounds(i?.dutyPerUnitPence ?? 0), other: pounds(i?.otherPerUnitPence ?? 0), supVat: pounds(i?.supplierVatPerUnitPence ?? 0), impVat: pounds(i?.importVatPerUnitPence ?? 0), retail: pounds(i?.proposedRetailPence),
    moq: i?.moq != null ? String(i.moq) : "", qty: String(i?.plannedOrderQty ?? 0), incoming: String(i?.incomingQty ?? 0), eta: i?.incomingEta ?? "", stage: (i?.stage ?? "researching") as LaunchStage, notes: i?.notes ?? "",
  });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const live: LaunchItem = { productHandle: handle, unitCostPence: toPence(f.unit), shippingPerUnitPence: toPence(f.ship) ?? 0, dutyPerUnitPence: toPence(f.duty) ?? 0, otherPerUnitPence: toPence(f.other) ?? 0, supplierVatPerUnitPence: toPence(f.supVat) ?? 0, importVatPerUnitPence: toPence(f.impVat) ?? 0, proposedRetailPence: toPence(f.retail), moq: toInt(f.moq), plannedOrderQty: Number(f.qty) || 0, incomingQty: Number(f.incoming) || 0, stage: f.stage };
  const m = marginOf(live, settings);
  const warn = planWarnings(live, settings);
  async function save() {
    setBusy(true);
    const r = await adminFetch(token, "/api/admin/launch", { method: "PUT", body: { kind: "item", value: { ...live, supplierName: f.supplierName, supplierContact: f.supplierContact, supplierUrl: f.supplierUrl, quoteNotes: f.quoteNotes, quoteDate: f.quoteDate, incomingEta: f.eta, notes: f.notes } } });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) await reload();
  }
  return (
    <details className="group py-6" open={Boolean(i)}>
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-3">
        <span className="text-row font-medium text-white">{title}</span>
        <span className="text-meta text-silver">{f.stage.replace(/_/g, " ")}{m ? ` · landed ${money(m.landedPence)} · contribution ${m.contributionPct}%` : ""}</span>
      </summary>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Stage"><select value={f.stage} onChange={set("stage")} className={field}>{STAGES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select></Field>
        <Field label="Supplier"><input value={f.supplierName} onChange={set("supplierName")} className={field} /></Field>
        <Field label="Contact"><input value={f.supplierContact} onChange={set("supplierContact")} className={field} /></Field>
        <Field label="Supplier link"><input type="url" value={f.supplierUrl} onChange={set("supplierUrl")} className={field} /></Field>
        <Field label="Unit cost (£)" hint="From the quote"><input inputMode="decimal" value={f.unit} onChange={set("unit")} className={field} /></Field>
        <Field label="Shipping per unit (£)"><input inputMode="decimal" value={f.ship} onChange={set("ship")} className={field} /></Field>
        <Field label="Duty per unit (£)"><input inputMode="decimal" value={f.duty} onChange={set("duty")} className={field} /></Field>
        <Field label="Other per unit (£)"><input inputMode="decimal" value={f.other} onChange={set("other")} className={field} /></Field>
        <Field label="Supplier VAT per unit (£)" hint={settings.vatRegistered ? "Left out of cost: reclaimable once registered" : "On the supplier's invoice. Not reclaimable while unregistered, so it counts as cost"}><input inputMode="decimal" value={f.supVat} onChange={set("supVat")} className={field} /></Field>
        <Field label="Import VAT per unit (£)" hint={settings.vatRegistered ? "Left out of cost: reclaimable once registered" : "Paid at import. Not reclaimable while unregistered, so it counts as cost"}><input inputMode="decimal" value={f.impVat} onChange={set("impVat")} className={field} /></Field>
        <Field label="Proposed retail (£)"><input inputMode="decimal" value={f.retail} onChange={set("retail")} className={field} /></Field>
        <Field label="Supplier minimum order"><input inputMode="numeric" value={f.moq} onChange={set("moq")} className={field} /></Field>
        <Field label="Planned order quantity"><input inputMode="numeric" value={f.qty} onChange={set("qty")} className={field} /></Field>
        <Field label="Quote date"><input type="date" value={f.quoteDate} onChange={set("quoteDate")} className={field} /></Field>
        <Field label="Incoming quantity"><input inputMode="numeric" value={f.incoming} onChange={set("incoming")} className={field} /></Field>
        <Field label="Incoming ETA"><input type="date" value={f.eta} onChange={set("eta")} className={field} /></Field>
        <div className="sm:col-span-2"><Field label="Quote notes"><textarea value={f.quoteNotes} onChange={set("quoteNotes")} rows={2} className={`${field} h-auto py-2`} /></Field></div>
        <div className="sm:col-span-2 lg:col-span-4"><Field label="Notes"><textarea value={f.notes} onChange={set("notes")} rows={2} className={`${field} h-auto py-2`} /></Field></div>
      </div>
      {m && (
        <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 text-meta sm:grid-cols-5">
          <div><dt className="text-fine text-ash">Landed per unit</dt><dd className="tabular text-white">{money(m.landedPence)}{m.irrecoverableVatPence > 0 && <span className="block text-fine text-ash">includes {money(m.irrecoverableVatPence)} VAT</span>}</dd></div>
          <div><dt className="text-fine text-ash">Gross margin</dt><dd className="tabular text-white">{money(m.grossPence)} ({m.grossPct}%)</dd></div>
          <div><dt className="text-fine text-ash">Fees per sale</dt><dd className="tabular text-white">{money(m.feePence)}</dd></div>
          <div><dt className="text-fine text-ash">Contribution</dt><dd className="tabular text-white">{money(m.contributionPence)} ({m.contributionPct}%)</dd></div>
          <div><dt className="text-fine text-ash">Order cost / break-even</dt><dd className="tabular text-white">{money(m.landedPence * live.plannedOrderQty)} / {m.breakEvenUnits ?? "–"} sales</dd></div>
        </dl>
      )}
      {warn.map((w) => <p key={w} role="status" className="mt-3 text-meta text-gold">{w}</p>)}
      <div className="mt-6"><Save busy={busy} msg={msg} onClick={save} /></div>
    </details>
  );
}
