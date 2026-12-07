"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, dateTime, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Table, Td, field } from "./ui";
import { StockCount } from "./stock-count";

type V = { id: string; product: string; variant: string; sku: string | null; lifecycle: string; sellable: boolean; onHand: number | null; reserved: number; available: number | null; threshold: number };
type Inc = { id: string; variant_id: string; quantity: number; eta: string | null; supplier: string | null; reference: string | null };
type Ledger = { id: number; before_qty: number | null; after_qty: number | null; delta: number | null; reason: string; note: string | null; actor: string; created_at: string };
const REASONS = [["received", "Received"], ["correction", "Correction"], ["count", "Stock count"], ["damaged", "Damaged or lost"], ["returned", "Returned"], ["other", "Other"]];

function InventoryDetails({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<{ variants: V[]; incoming: Inc[] }>(token, "/api/admin/inventory");
  const [edit, setEdit] = useState<string | null>(null);
  const [form, setForm] = useState({ mode: "set", value: "", reason: "count", note: "" });
  const [msg, setMsg] = useState("");
  const [ledgerFor, setLedgerFor] = useState<string | null>(null);
  const ledger = useAdminGet<{ ledger: Ledger[] }>(token, ledgerFor ? `/api/admin/inventory?ledger=${ledgerFor}` : null);
  const [inc, setInc] = useState({ variantId: "", quantity: "", eta: "", supplier: "", reference: "" });
  async function post(body: Record<string, unknown>, ok: string) {
    setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/inventory", { method: "POST", body });
    setMsg(r.ok ? ok : r.data.error ?? "Could not save."); if (r.ok) { reload(); setEdit(null); }
  }
  const name = (id: string) => { const v = data?.variants.find((x) => x.id === id); return v ? `${v.product} · ${v.variant}` : id; };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <p role="status" className="min-h-6 text-meta text-silver">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && (<>
          <section aria-labelledby="inv-h">
            <h2 id="inv-h" className="t-sub">Stock by variant</h2>
            <p className="mt-2 max-w-2xl text-meta text-silver">On hand, minus what customers are holding in checkout, is what can still be sold. Stock can never go below zero or below what is held. Every change is written to the ledger.</p>
            {data.variants.length === 0 ? <Empty>No products yet. Run the seed script (docs/DATABASE.md).</Empty> : (
              <div className="mt-6"><Table caption="Stock" head={["Product", "SKU", "On hand", "Held", "Available", ""]}>
                {data.variants.map((v) => (
                  <tr key={v.id}>
                    <Td><span className="font-medium text-white">{v.product}</span><span className="block text-fine text-ash">{v.variant}{!v.sellable ? ` · not on sale (${v.lifecycle.replace("_", " ")})` : ""}</span></Td>
                    <Td className="tabular">{v.sku ?? <span className="text-ash">None</span>}</Td>
                    <Td className="tabular">{v.onHand ?? <span className="text-ash">Not tracked</span>}</Td><Td className="tabular">{v.reserved}</Td>
                    <Td className={`tabular ${v.available !== null && v.available <= v.threshold ? "text-gold" : ""}`}>{v.available ?? "–"}</Td>
                    <Td><div className="flex gap-3"><button type="button" onClick={() => { setEdit(edit === v.id ? null : v.id); setForm({ mode: v.onHand === null ? "set" : "delta", value: "", reason: v.onHand === null ? "count" : "received", note: "" }); }} aria-expanded={edit === v.id} className="min-h-11 text-meta text-white underline-offset-4 hover:underline">Adjust</button><button type="button" onClick={() => setLedgerFor(ledgerFor === v.id ? null : v.id)} className="min-h-11 text-meta text-silver underline-offset-4 hover:underline">History</button></div>
                      {edit === v.id && (
                        <form className="mt-2 grid max-w-xs gap-3" onSubmit={(e) => { e.preventDefault(); post({ op: "adjust", variantId: v.id, ...form, value: form.mode === "untrack" ? null : Number(form.value) }, "Stock updated."); }}>
                          <Field label="Change"><select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white"><option value="set">Set the count to</option>{v.onHand !== null && <option value="delta">Add or remove (use − to remove)</option>}<option value="untrack">Stop tracking (unlimited)</option></select></Field>
                          {form.mode !== "untrack" && <Field label="Units"><input required inputMode="numeric" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value.replace(/[^\d-]/g, "") })} className={field} /></Field>}
                          <Field label="Reason"><select value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white">{REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
                          <Field label="Note (optional)"><input maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={field} /></Field>
                          <div><button type="submit" className={btn("primary", "sm")}>Save</button></div>
                        </form>)}
                    </Td>
                  </tr>
                ))}
              </Table></div>
            )}
            {ledgerFor && <div className="mt-8"><h3 className="text-row font-medium text-white">History: {name(ledgerFor)}</h3>
              <Async loading={ledger.loading} error={ledger.error}>{ledger.data && (ledger.data.ledger.length === 0 ? <Empty>No changes recorded yet.</Empty> :
                <div className="mt-3"><Table caption="Stock history" head={["When", "Change", "Result", "Reason", "By"]}>{ledger.data.ledger.map((l) => <tr key={l.id}><Td>{dateTime(l.created_at)}</Td><Td className="tabular">{l.delta === null ? "untracked" : l.delta > 0 ? `+${l.delta}` : l.delta}</Td><Td className="tabular">{l.before_qty ?? "–"} → {l.after_qty ?? "–"}</Td><Td>{l.reason}{l.note ? ` · ${l.note}` : ""}</Td><Td className="text-ash">{l.actor.startsWith("admin:") ? "You" : l.actor}</Td></tr>)}</Table></div>)}</Async></div>}
          </section>

          <section aria-labelledby="inc-h">
            <h2 id="inc-h" className="t-sub">Incoming stock</h2>
            <p className="mt-2 max-w-2xl text-meta text-silver">Record a shipment when you order it. When it arrives, press Receive: the units are added once and cannot be received twice.</p>
            {data.incoming.length > 0 && <div className="mt-6"><Table caption="Expected shipments" head={["Variant", "Units", "Expected", "Supplier", ""]}>
              {data.incoming.map((i) => <tr key={i.id}><Td className="text-white">{name(i.variant_id)}</Td><Td className="tabular">{i.quantity}</Td><Td>{dateShort(i.eta)}</Td><Td>{i.supplier ?? "–"}{i.reference ? ` · ${i.reference}` : ""}</Td>
                <Td><div className="flex gap-3"><button type="button" onClick={() => { if (window.confirm(`Add ${i.quantity} units to stock?`)) post({ op: "receive", id: i.id }, "Received into stock."); }} className="min-h-11 text-meta text-white underline-offset-4 hover:underline">Receive</button><button type="button" onClick={() => { if (window.confirm("Cancel this shipment?")) post({ op: "cancel_incoming", id: i.id }, "Cancelled."); }} className="min-h-11 text-meta text-silver underline-offset-4 hover:underline">Cancel</button></div></Td></tr>)}
            </Table></div>}
            <form className="mt-8 grid max-w-xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); post({ op: "incoming", ...inc, quantity: Number(inc.quantity), eta: inc.eta || null }, "Shipment recorded."); setInc({ variantId: "", quantity: "", eta: "", supplier: "", reference: "" }); }}>
              <Field label="Variant"><select required value={inc.variantId} onChange={(e) => setInc({ ...inc, variantId: e.target.value })} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white"><option value="">Choose…</option>{data.variants.map((v) => <option key={v.id} value={v.id}>{v.product} · {v.variant}</option>)}</select></Field>
              <Field label="Units"><input required inputMode="numeric" value={inc.quantity} onChange={(e) => setInc({ ...inc, quantity: e.target.value.replace(/\D/g, "") })} className={field} /></Field>
              <Field label="Expected date"><input type="date" value={inc.eta} onChange={(e) => setInc({ ...inc, eta: e.target.value })} className={field} /></Field>
              <Field label="Supplier"><input maxLength={120} value={inc.supplier} onChange={(e) => setInc({ ...inc, supplier: e.target.value })} className={field} /></Field>
              <Field label="Your reference"><input maxLength={120} value={inc.reference} onChange={(e) => setInc({ ...inc, reference: e.target.value })} className={field} /></Field>
              <div className="flex items-end"><button type="submit" className={btn("primary", "sm")}>Record shipment</button></div>
            </form>
          </section>
        </>)}
      </Async>
    </div>
  );
}

export function InventoryScreen({ token }: { token: string }) {
  const [view, setView] = useState<"count" | "details">("count");
  return (
    <div>
      <div className="mb-8 flex gap-2" role="group" aria-label="Stock view">
        {([["count", "Count stock"], ["details", "Details and shipments"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`min-h-11 rounded-full border px-5 text-meta ${view === k ? "border-white bg-white text-black" : "border-line-strong text-silver hover:text-white"}`}>{l}</button>)}
      </div>
      {view === "count" ? <StockCount token={token} /> : <InventoryDetails token={token} />}
    </div>
  );
}

export function InventoryApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <InventoryScreen token={token} />}</AdminScreen>;
}
