"use client";

import { useState } from "react";
import { formatFtIn, type SizeGuide, type SizeRow } from "@/lib/size-guide";
import type { InventoryPlan, PlanRow } from "@/lib/winter-inventory";
import { btn } from "../ui/button";
import { adminFetch } from "./api";

const inp = "h-10 w-full min-w-0 rounded border border-line-strong bg-transparent px-2 text-[15px] text-white focus:border-white";
const FIELDS: [keyof SizeRow, string][] = [["refHeightCm", "Reference height"], ["minHeightCm", "Min height"], ["maxHeightCm", "Max height"], ["lengthCm", "Garment length"], ["chestCm", "Chest width"], ["shoulderCm", "Shoulder"], ["sleeveCm", "Sleeve"]];

/** Admin > Winter Drop > Size guide. Draft until a row is marked confirmed; customers only ever see confirmed rows. Feet and inches are worked out automatically. */
export function SizeGuideEditor({ guide, token, onSaved }: { guide: SizeGuide; token: string; onSaved: () => void }) {
  const [rows, setRows] = useState<SizeRow[]>(guide.rows); const [fit, setFit] = useState(guide.fitNote); const [msg, setMsg] = useState("");
  const set = (i: number, patch: Partial<SizeRow>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  async function save() {
    setMsg("Saving…");
    const r = await adminFetch(token, "/api/admin/winter-drop", { method: "PUT", body: { sizeGuide: { rows, fitNote: fit, ankleGapCm: guide.ankleGapCm } } });
    setMsg(r.ok ? "Saved. Customers see only the rows marked confirmed." : (r.data as { error?: string }).error ?? "Could not save."); if (r.ok) onSaved();
  }
  return (
    <section aria-label="Size guide" className="max-w-5xl">
      <h2 className="t-sub">Size guide</h2>
      <p className="mt-2 text-meta text-silver">All centimetres. Rows stay DRAFT (hidden from customers, and not purchasable) until you tick Confirmed after the supplier confirms them. Chest, shoulder and sleeve are optional until supplied.</p>
      <div className="mt-4 grid gap-4">
        {rows.map((r, i) => (
          <fieldset key={r.size} className="grid gap-3 border-t border-line pt-4">
            <legend className="sr-only">Size {r.size}</legend>
            <div className="flex flex-wrap items-center gap-4"><span className="text-ui font-medium text-white">{r.size}</span>
              <label className="flex items-center gap-2 text-meta text-silver"><input type="checkbox" checked={r.confirmed} onChange={(e) => set(i, { confirmed: e.target.checked })} />Confirmed by supplier</label>
              <label className="flex items-center gap-2 text-meta text-silver"><input type="checkbox" checked={r.available} onChange={(e) => set(i, { available: e.target.checked })} />Available to order</label></div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {FIELDS.map(([k, label]) => (
                <label key={k} className="grid gap-1 text-fine text-silver">{label} (cm){(k === "refHeightCm" || k === "minHeightCm" || k === "maxHeightCm") && r[k] ? <span className="text-ash"> = {formatFtIn(r[k] as number)}</span> : null}
                  <input inputMode="decimal" className={inp} value={r[k] === null ? "" : String(r[k])} onChange={(e) => set(i, { [k]: num(e.target.value) } as Partial<SizeRow>)} /></label>
              ))}
              <label className="col-span-2 grid gap-1 text-fine text-silver">Fit note<input className={inp} value={r.fit} onChange={(e) => set(i, { fit: e.target.value })} /></label>
            </div>
          </fieldset>
        ))}
      </div>
      <label className="mt-4 grid max-w-2xl gap-1 text-fine text-silver">Fit description shown to customers<input className={inp} value={fit} onChange={(e) => setFit(e.target.value)} /></label>
      <div className="mt-4 flex items-center gap-4"><button type="button" className={btn("primary", "sm")} onClick={() => void save()}>Save size guide</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </section>
  );
}

/** The purchasing plan: modelling samples kept apart from customer units; pre-orders held or paid; demand that never commits. */
export function PurchasingPlanPanel({ plan, token, onSaved }: { plan: { config: InventoryPlan; rows: PlanRow[]; supplierCsv: string }; token: string; onSaved: () => void }) {
  const [cfg, setCfg] = useState<InventoryPlan>(plan.config); const [msg, setMsg] = useState("");
  const setC = (colour: string, k: keyof InventoryPlan["colours"][string], v: string) => setCfg({ ...cfg, colours: { ...cfg.colours, [colour]: { ...cfg.colours[colour], [k]: Number(v) || 0 } } });
  async function save() { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/winter-drop", { method: "PUT", body: { inventoryPlan: cfg } }); setMsg(r.ok ? "Saved." : (r.data as { error?: string }).error ?? "Could not save."); if (r.ok) onSaved(); }
  function download() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([plan.supplierCsv], { type: "text/csv" })); a.download = "winter-supplier-sheet.csv"; a.click(); URL.revokeObjectURL(a.href); }
  const total = (k: "modelling" | "planned") => plan.rows.reduce((a, r) => a + r[k], 0);
  return (
    <section aria-label="Purchasing plan" className="max-w-5xl">
      <h2 className="t-sub">Purchasing plan</h2>
      <p className="mt-2 text-meta text-silver">Plan: {total("modelling")} modelling samples (personal use, never sold) plus {total("planned")} customer units. A unit counts as sellable stock only after you mark it received. Registrations show demand but never commit you to buy.</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-meta"><thead><tr className="text-left text-silver">{["Colour", "Modelling", "Customer planned", "Ordered", "Received", "Pre-orders held or paid", "Needed beyond plan", "Registrations", "Said yes"].map((h) => <th key={h} className="py-2 pr-3">{h}</th>)}</tr></thead>
        <tbody>{plan.rows.map((r) => (
          <tr key={r.colour} className="border-t border-line"><td className="py-2 pr-3 text-white">{r.colour}</td>
            {(["modelling", "customerPlanned", "customerOrdered", "customerReceived"] as const).map((k) => <td key={k} className="py-2 pr-3"><input inputMode="numeric" aria-label={`${r.colour} ${k}`} className={`${inp} w-16`} value={cfg.colours[r.colour]?.[k] ?? 0} onChange={(e) => setC(r.colour, k, e.target.value)} /></td>)}
            <td className="tabular py-2 pr-3 text-white">{r.allocated}</td><td className="tabular py-2 pr-3 text-white">{r.additionalNeeded}</td><td className="tabular py-2 pr-3 text-white">{r.registrations}</td><td className="tabular py-2 pr-3 text-white">{r.strongIntent}</td></tr>
        ))}</tbody></table></div>
      <div className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className={btn("primary", "sm")} onClick={() => void save()}>Save plan</button><button type="button" className={btn("outline", "sm")} onClick={download}>Download supplier sheet</button><p role="status" className="text-meta text-silver">{msg}</p></div>
    </section>
  );
}
