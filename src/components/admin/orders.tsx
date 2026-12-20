"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateTime, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Table, Td, field, money } from "./ui";

type Row = { id: string; order_number: number; created_at: string; customer_name: string | null; email: string | null; total_pence: number; refunded_pence: number; payment_status: string; fulfilment_status: string; needs_review: boolean; stripe_session_id?: string | null; review_reason: string | null; shipping_country: string | null };
type Detail = { order: Row & { phone: string | null; shipping_address: Record<string, string> | null; shipping_pence: number; discount_pence: number; tracking_carrier: string | null; tracking_number: string | null; tracking_url: string | null; internal_notes: string | null; shipping_country: string | null; shipping_cost_actual_pence: number | null; shipping_cost_note: string | null; items: { intl?: { service: string; zone: string; weightG: number; postagePence: number } } | null }; items: { title: string; variant_title: string | null; sku: string | null; quantity: number; unit_pence: number | null; bundle_id: string | null }[]; bundles: { id: string; box_id: string; copies: number; message: string | null; components: { title: string; variantTitle?: string; quantity: number }[] }[] };
const ROW = "grid grid-cols-2 items-center gap-x-4 gap-y-1 text-meta md:grid md:grid-cols-[6.5rem_9rem_minmax(0,1fr)_7rem_8rem_8rem_4rem] md:[&]:grid";
const NEXT: Record<string, string[]> = { unfulfilled: ["packed", "shipped", "cancelled"], packed: ["unfulfilled", "shipped", "cancelled"], shipped: ["delivered"], delivered: [], cancelled: [] };

export function OrdersScreen({ token }: { token: string }) {
  const params = useSearchParams();
  const [filters, setFilters] = useState({ payment: "", fulfilment: "", review: false, number: params.get("number") ?? "" });
  const qs = new URLSearchParams(); if (filters.payment) qs.set("payment", filters.payment); if (filters.fulfilment) qs.set("fulfilment", filters.fulfilment); if (filters.review) qs.set("review", "1"); if (/^\d+$/.test(filters.number)) qs.set("number", filters.number);
  const { data, loading, error, reload } = useAdminGet<{ orders: Row[]; total: number }>(token, `/api/admin/orders?${qs}`);
  const [open, setOpen] = useState<string | null>(null);
  const sel = "h-11 rounded border border-line-strong bg-black px-2 text-meta text-white";
  return (
    <div>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Order number"><input inputMode="numeric" value={filters.number} onChange={(e) => setFilters({ ...filters, number: e.target.value.replace(/\D/g, "") })} className={`${field} w-32`} /></Field>
        <Field label="Payment"><select value={filters.payment} onChange={(e) => setFilters({ ...filters, payment: e.target.value })} className={sel}><option value="">Any</option>{["paid", "pending", "failed", "partially_refunded", "refunded"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></Field>
        <Field label="Fulfilment"><select value={filters.fulfilment} onChange={(e) => setFilters({ ...filters, fulfilment: e.target.value })} className={sel}><option value="">Any</option>{["unfulfilled", "packed", "shipped", "delivered", "cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
        <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={filters.review} onChange={(e) => setFilters({ ...filters, review: e.target.checked })} />Needs review only</label>
      </div>
      <div className="mt-8">
        <Async loading={loading} error={error} retry={reload}>
          {data && (data.orders.length === 0 ? <Empty>No orders match. Orders appear here once a customer has paid.</Empty> : (
            <ul aria-label="Orders" className="border-b border-line">
              <li aria-hidden="true" className={`max-md:hidden border-t border-line py-2.5 text-fine text-ash ${ROW}`}><span>Order</span><span>Placed</span><span>Customer</span><span>Total</span><span>Payment</span><span>Fulfilment</span><span /></li>
              {data.orders.map((o) => (
                <li key={o.id} className={`border-t border-line py-4 ${ROW}`}>
                  <span className="font-medium text-white">#{o.order_number}{o.stripe_session_id?.startsWith("cs_test_") && <span className="ml-2 text-silver">Test order, not counted in reports</span>}{o.needs_review && <span className="ml-2 text-gold">Review</span>}</span>
                  <span className="text-silver">{dateTime(o.created_at)}</span>
                  <span className="min-w-0 break-words text-silver">{o.customer_name ?? o.email ?? "–"}</span>
                  <span className="tabular text-white">{money(o.total_pence)}{o.refunded_pence > 0 && <span className="block text-fine text-ash">Refunded {money(o.refunded_pence)}</span>}</span>
                  <span className="text-silver">{o.payment_status.replace("_", " ")}</span>
                  <span className="text-silver">{o.fulfilment_status}</span>
                  <button type="button" onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id} className="min-h-11 justify-self-start text-meta text-white underline-offset-4 hover:underline">{open === o.id ? "Close" : "Open"}</button>
                </li>
              ))}
            </ul>
          ))}
        </Async>
      </div>
      {open && <OrderPanel key={open} token={token} id={open} onChanged={reload} />}
    </div>
  );
}

function OrderPanel({ token, id, onChanged }: { token: string; id: string; onChanged: () => void }) {
  const { data, loading, error, reload } = useAdminGet<Detail>(token, `/api/admin/orders?id=${id}`);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ status: "", carrier: "", trackingNumber: "", trackingUrl: "", notify: true });
  const [note, setNote] = useState<string | null>(null);
  const [cost, setCost] = useState<string | null>(null);
  async function act(body: Record<string, unknown>, ok: string) {
    setMsg("Saving…");
    const r = await adminFetch<{ emailed?: boolean; sent?: boolean }>(token, "/api/admin/orders", { method: "PATCH", body: { id, ...body } });
    setMsg(r.ok ? `${ok}${r.data.emailed ? " Shipping email queued." : ""}${r.data.sent === false ? " The email could not be sent (check email setup)." : ""}` : r.data.error ?? "Could not save."); if (r.ok) { reload(); onChanged(); }
  }
  return (
    <section aria-label="Order detail" className="mt-10 border-t border-line pt-8">
      <Async loading={loading} error={error} retry={reload}>
        {data && (() => {
          const o = data.order; const a = o.shipping_address ?? {};
          const next = NEXT[o.fulfilment_status] ?? [];
          return (
            <div className="grid gap-10 lg:grid-cols-2 [&>*]:min-w-0">
              <div className="grid content-start gap-6">
                <div><h2 className="t-sub">Order #{o.order_number}</h2><p className="mt-1 text-meta text-silver">{dateTime(o.created_at)} · {o.payment_status.replace("_", " ")} · {o.fulfilment_status}</p></div>
                {o.needs_review && <div role="note" className="border border-gold/60 p-4 text-meta text-white"><p className="font-medium">Needs your review</p><p className="mt-1 text-silver">{o.review_reason}. The customer has paid. Check stock and the Stripe payment, then refund or fulfil.</p><button type="button" onClick={() => act({ action: "clear_review" }, "Marked as reviewed.")} className={btn("outline", "sm", "mt-3")}>Mark as reviewed</button></div>}
                <Table caption="Items" head={["Item", "Qty", "Price"]}>
                  {data.items.filter((i) => !i.bundle_id).map((i, n) => <tr key={n}><Td><span className="text-white">{i.title}</span>{i.variant_title && i.variant_title !== "Default" && <span className="block text-fine text-ash">{i.variant_title}</span>}{i.sku && <span className="block text-fine text-ash">SKU {i.sku}</span>}</Td><Td className="tabular">{i.quantity}</Td><Td className="tabular">{money(i.unit_pence)}</Td></tr>)}
                </Table>
                {data.bundles.map((b) => (
                  <div key={b.id} className="border-t border-line pt-4"><p className="font-medium text-white">Gift box: {b.box_id} × {b.copies}</p>
                    <ul className="mt-2 text-meta text-silver">{b.components.map((c, n) => <li key={n}>{c.quantity} × {c.title}{c.variantTitle && c.variantTitle !== "Default" ? ` (${c.variantTitle})` : ""}</li>)}</ul>
                    {b.message ? <p className="mt-3 whitespace-pre-wrap border-l border-line pl-3 text-meta text-white">{b.message}</p> : <p className="mt-3 text-fine text-ash">No gift message.</p>}</div>
                ))}
                <dl className="grid grid-cols-2 gap-y-1 text-meta"><dt className="text-silver">Shipping</dt><dd className="tabular text-right">{money(o.shipping_pence)}</dd><dt className="text-silver">Discount</dt><dd className="tabular text-right">{money(o.discount_pence)}</dd><dt className="font-medium text-white">Total</dt><dd className="tabular text-right font-medium text-white">{money(o.total_pence)}</dd></dl>
              </div>
              <div className="grid content-start gap-8">
                <div><h3 className="text-row font-medium text-white">Deliver to</h3><address className="mt-2 text-meta not-italic text-silver">{o.customer_name}<br />{[a.line1, a.line2, a.city, a.postal_code, a.country].filter(Boolean).join(", ")}<br />{o.email}{o.phone ? ` · ${o.phone}` : ""}</address><p className="mt-2 text-fine text-ash">Personal information. Do not copy it into documents or chats.</p></div>
                {next.length > 0 ? (
                  <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (f.status) act({ action: "fulfil", status: f.status, carrier: f.carrier, trackingNumber: f.trackingNumber, trackingUrl: f.trackingUrl, notify: f.notify }, `Marked ${f.status}.`); }}>
                    <h3 className="text-row font-medium text-white">Update fulfilment</h3>
                    <Field label="New status"><select required value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="h-11 rounded border border-line-strong bg-black px-2 text-meta text-white"><option value="">Choose…</option>{next.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
                    {f.status === "shipped" && <>
                      <Field label="Carrier"><input value={f.carrier} onChange={(e) => setF({ ...f, carrier: e.target.value })} className={field} placeholder="e.g. Royal Mail" /></Field>
                      <Field label="Tracking number"><input value={f.trackingNumber} onChange={(e) => setF({ ...f, trackingNumber: e.target.value })} className={field} /></Field>
                      <Field label="Tracking link" hint="Must start with https://"><input type="url" value={f.trackingUrl} onChange={(e) => setF({ ...f, trackingUrl: e.target.value })} className={field} /></Field>
                      <label className="flex min-h-11 items-center gap-2 text-meta text-silver"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} />Email the customer that it has been sent</label>
                    </>}
                    <div><button type="submit" className={btn("primary", "sm")}>Save status</button></div>
                  </form>
                ) : <p className="text-meta text-ash">This order is {o.fulfilment_status}; no further fulfilment steps.</p>}
                {o.items?.intl && (
                  <div className="grid gap-2 border border-line p-4 text-meta">
                    <p className="font-medium text-white">Shipping cost (international, {o.shipping_country})</p>
                    <p className="text-silver">{o.items.intl.service} · zone {o.items.intl.zone} · packed {o.items.intl.weightG}g · customer paid £{(o.shipping_pence / 100).toFixed(2)} · estimated postage £{(o.items.intl.postagePence / 100).toFixed(2)}{o.shipping_cost_actual_pence !== null ? ` · actual £${(o.shipping_cost_actual_pence / 100).toFixed(2)} (${o.shipping_cost_actual_pence - o.items.intl.postagePence >= 0 ? "+" : "-"}£${(Math.abs(o.shipping_cost_actual_pence - o.items.intl.postagePence) / 100).toFixed(2)} against estimate)` : " · actual not entered yet"}</p>
                    <div className="flex flex-wrap items-end gap-3"><Field label="Postage you actually paid (£)"><input inputMode="decimal" value={cost ?? (o.shipping_cost_actual_pence !== null ? (o.shipping_cost_actual_pence / 100).toFixed(2) : "")} onChange={(e) => setCost(e.target.value)} className={field} /></Field><button type="button" className={btn("outline", "sm")} onClick={() => act({ action: "shipping_cost", actualPounds: cost ?? (o.shipping_cost_actual_pence !== null ? (o.shipping_cost_actual_pence / 100).toFixed(2) : "") }, "Postage cost saved.")}>Save</button></div>
                  </div>
                )}
                {o.tracking_number && <p className="text-meta text-silver">Tracking: {o.tracking_carrier} {o.tracking_number}</p>}
                <div className="grid gap-3"><Field label="Internal note (never shown to the customer)"><textarea rows={3} value={note ?? o.internal_notes ?? ""} onChange={(e) => setNote(e.target.value)} className={`${field} h-auto py-2`} maxLength={2000} /></Field><div><button type="button" onClick={() => act({ action: "note", note: note ?? o.internal_notes ?? "" }, "Note saved.")} className={btn("outline", "sm")}>Save note</button></div></div>
                <div><button type="button" onClick={() => act({ action: "resend_confirmation" }, "Confirmation email queued.")} className={btn("outline", "sm")}>Resend confirmation email</button></div>
                <p role="status" className="min-h-6 text-meta text-silver">{msg}</p>
              </div>
            </div>
          );
        })()}
      </Async>
    </section>
  );
}

export function OrdersApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <OrdersScreen token={token} />}</AdminScreen>;
}
