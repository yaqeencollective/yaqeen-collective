"use client";

import Link from "next/link";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { Stat, Table, Td, money } from "./ui";

type Overview = {
  window: string; orders: { paid: number; grossPence: number; refundedPence: number; netPence: number };
  needsReview: { count: number; orders: { order_number: number; review_reason: string }[] };
  toFulfil: { count: number; orders: { order_number: number; created_at: string; customer_name: string | null }[] };
  lowStock: { id: string; product: string; variant: string; sku: string | null; stock: number }[];
  incoming: { shipments: number; units: number; nextEta: string | null };
  people: { waitlistActive: number; subscribers: number; newMessages: number; newWholesale: number };
  integrity: { severity: string; check_name: string; n: number }[]; products: number; unavailable: string[];
  systems: { emailFailed: number; emailQueued: number; webhookFailed: number };
  vat: { trailing12Pence: number; thresholdPence: number; percent: number; state: string; label: string | null; registered: boolean } | null;
};

const LABEL: Record<string, string> = { negative_stock: "Negative stock", reserved_exceeds_stock: "More held than in stock", stale_holds: "Old checkout holds not released", paid_order_without_items: "Paid order missing its lines", orders_needing_review: "Orders needing review", sellable_variant_untracked_stock: "On sale without a stock count", sellable_variant_without_sku: "On sale without a SKU" };

export function OverviewScreen({ token }: { token: string }) {
  const { data: d, loading, error, reload } = useAdminGet<Overview>(token, "/api/admin/overview");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {d && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
          <section aria-labelledby="ov-orders">
            <h2 id="ov-orders" className="t-sub">Orders, {d.window}</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
              <Stat label="Paid orders" value={d.orders.paid} />
              <Stat label="Taken" value={money(d.orders.grossPence)} sub="Before refunds" />
              <Stat label="Refunded" value={money(d.orders.refundedPence)} />
              <Stat label="Net" value={money(d.orders.netPence)} sub="Before costs and card fees" />
            </div>
          </section>

          <section aria-labelledby="ov-todo">
            <h2 id="ov-todo" className="t-sub">Needs you</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
              <Stat label="To pack and send" value={d.toFulfil.count} tone={d.toFulfil.count ? "warn" : undefined} />
              <Stat label="Orders to review" value={d.needsReview.count} tone={d.needsReview.count ? "warn" : undefined} sub="Paid, but something did not match" />
              <Stat label="New messages" value={d.people.newMessages} />
              <Stat label="New trade enquiries" value={d.people.newWholesale} />
              <Stat label="Payment events failed" value={d.systems.webhookFailed} tone={d.systems.webhookFailed ? "warn" : undefined} sub="Stripe to site; resend from Stripe" />
              <Stat label="Emails failed" value={d.systems.emailFailed} tone={d.systems.emailFailed ? "warn" : undefined} sub={d.systems.emailQueued ? `${d.systems.emailQueued} waiting to send (not sent until email is set up)` : "None waiting"} />
            </div>
            {d.toFulfil.orders.length > 0 && (
              <div className="mt-8"><Table caption="Orders waiting to be sent" head={["Order", "Placed", "Customer"]}>
                {d.toFulfil.orders.map((o) => <tr key={o.order_number}><Td><Link href={`/admin/orders?number=${o.order_number}`} className="font-medium text-white underline-offset-4 hover:underline">#{o.order_number}</Link></Td><Td>{dateShort(o.created_at)}</Td><Td>{o.customer_name ?? "–"}</Td></tr>)}
              </Table></div>
            )}
          </section>

          {d.vat && (
            <section aria-labelledby="ov-vat">
              <h2 id="ov-vat" className="t-sub">VAT</h2>
              <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
                <Stat label="Last 12 months" value={money(d.vat.trailing12Pence)} sub={`${d.vat.percent}% of ${money(d.vat.thresholdPence)}`} tone={d.vat.state === "clear" ? undefined : "warn"} />
                <Stat label="Status" value={d.vat.state === "over" ? "Over" : d.vat.state === "warning" ? d.vat.label ?? "Warning" : "Clear"} sub={d.vat.registered ? "VAT-registered" : "Not VAT-registered"} tone={d.vat.state === "clear" ? undefined : "warn"} />
              </div>
              <p className="mt-4 text-meta"><Link href="/admin/vat" className="text-white underline-offset-4 hover:underline">Open the VAT monitor</Link></p>
            </section>
          )}

          <section aria-labelledby="ov-stock">
            <h2 id="ov-stock" className="t-sub">Stock</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
              <Stat label="Products" value={d.products} />
              <Stat label="Running low" value={d.lowStock.length} tone={d.lowStock.length ? "warn" : undefined} />
              <Stat label="Incoming shipments" value={d.incoming.shipments} sub={d.incoming.units ? `${d.incoming.units} units${d.incoming.nextEta ? `, next ${dateShort(d.incoming.nextEta)}` : ""}` : undefined} />
              <Stat label="On the waiting list" value={d.people.waitlistActive} sub="Registrations, not purchases" />
            </div>
            {d.lowStock.length > 0 ? (
              <div className="mt-8"><Table caption="Low stock" head={["Product", "Variant", "SKU", "Left"]}>
                {d.lowStock.map((v) => <tr key={v.id}><Td className="font-medium text-white">{v.product}</Td><Td>{v.variant}</Td><Td className="tabular">{v.sku ?? "–"}</Td><Td className="tabular">{v.stock}</Td></tr>)}
              </Table></div>
            ) : <p className="mt-6 text-meta text-ash">Nothing on sale is at or below its low-stock level.</p>}
          </section>

          <section aria-labelledby="ov-health">
            <h2 id="ov-health" className="t-sub">Data health</h2>
            {d.integrity.length === 0 ? <p className="mt-4 text-meta text-silver">All inventory and order checks pass.</p> : (
              <ul className="mt-4 grid gap-2 text-meta">{d.integrity.map((r) => <li key={r.check_name} className="flex gap-3 border-t border-line py-3"><span className={`tabular w-8 ${r.severity === "error" ? "text-gold" : "text-silver"}`}>{r.n}</span><span className="text-white">{LABEL[r.check_name] ?? r.check_name}</span><span className="text-ash">{r.severity === "error" ? "Fix before selling" : "Worth a look"}</span></li>)}</ul>
            )}
          </section>

          <section aria-labelledby="ov-na">
            <h2 id="ov-na" className="t-sub">Not tracked yet</h2>
            <p className="mt-2 max-w-2xl text-meta text-silver">These numbers are not shown because the system does not measure them. Nothing here is estimated.</p>
            <ul className="mt-4 grid gap-1 text-meta text-ash">{d.unavailable.map((u) => <li key={u} className="border-t border-line py-3">{u}</li>)}</ul>
          </section>
          {d.orders.paid === 0 && <Empty>No paid orders in the last 30 days.</Empty>}
        </div>
      )}
    </Async>
  );
}

export function OverviewApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <OverviewScreen token={token} />}</AdminScreen>;
}
