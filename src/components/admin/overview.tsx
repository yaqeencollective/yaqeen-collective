"use client";

import Link from "next/link";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { Stat, Table, Td, money } from "./ui";

type Overview = {
  sales?: { today: { orders: number; netPence: number }; week: { orders: number; netPence: number }; month: { orders: number; netPence: number }; preorders: number; aovPence: number | null; topProducts: [string, number][]; topVariants: [string, number][]; recurringCostsPence: number };
  window: string; orders: { paid: number; grossPence: number; refundedPence: number; netPence: number };
  needsReview: { count: number; orders: { order_number: number; review_reason: string }[] };
  toFulfil: { count: number; orders: { order_number: number; created_at: string; customer_name: string | null }[] };
  lowStock: { id: string; product: string; variant: string; sku: string | null; stock: number }[];
  incoming: { shipments: number; units: number; nextEta: string | null };
  people: { waitlistActive: number; subscribers: number; newMessages: number; newWholesale: number };
  integrity: { severity: string; check_name: string; n: number }[]; products: number; unavailable: string[];
  systems: { emailFailed: number; emailQueued: number; webhookFailed: number };
  work?: Work;
  vat: { trailing12Pence: number; thresholdPence: number; percent: number; state: string; label: string | null; registered: boolean } | null;
};

type Work = {
  approvals: { count: number; duplicates?: number; byAgent: Record<string, number>; newest: { id: string; agent: string; title: string }[] };
  outreach: { draftsPending: number; followUpsDue: number; activeProspects: number; due: { name: string; segment: string; status: string }[] };
  winter: { strongIntent?: number; registrations: number; withConsent: number; topColours: [string, number][]; topSizes: [string, number][]; topSources: [string, number][] };
  suppliers: { count: number; quotes: number };
  restock?: { requests: number; top: [string, number][] };
  recentRuns: { id: string; agent: string; status: string; summary: string | null; at: string }[];
};
const tally = (t: [string, number][]) => (t.length ? t.map(([k, n]) => `${k} ${n}`).join(", ") : "none yet");

/** The Today action centre: one place that reads what the agents prepared and what needs a decision, with a link into the module that owns each thing. */
function Today({ d }: { d: Overview }) {
  const w = d.work; if (!w) return null;
  const row = "flex min-h-11 items-center justify-between gap-4 border-t border-line py-3 text-meta";
  const go = "text-white underline-offset-4 hover:underline";
  return (
    <section aria-labelledby="ov-today">
      <h2 id="ov-today" className="t-sub">Decisions waiting for you</h2>
      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        <Stat label="Agent work to approve" value={w.approvals.count} tone={w.approvals.count ? "warn" : undefined} sub={<><Link href="/admin/agents#ag-appr" className={go}>Open approvals</Link>{w.approvals.duplicates ? ` · ${w.approvals.duplicates} look like duplicates (nothing is removed)` : ""}</>} />
        <Stat label="Outreach drafts to approve" value={w.outreach.draftsPending} tone={w.outreach.draftsPending ? "warn" : undefined} sub={<Link href="/admin/outreach" className={go}>Open outreach</Link>} />
        <Stat label="Prospects awaiting follow-up" value={w.outreach.followUpsDue} tone={w.outreach.followUpsDue ? "warn" : undefined} sub={`${w.outreach.activeProspects} active`} />
        <Stat label="Orders to pack and send" value={d.toFulfil.count} tone={d.toFulfil.count ? "warn" : undefined} sub={<Link href="/admin/orders" className={go}>Open orders</Link>} />
      </div>
      {w.approvals.newest.length > 0 && (
        <ul className="mt-6" aria-label="Newest approvals">{w.approvals.newest.map((a) => <li key={a.id} className={row}><span className="min-w-0 truncate text-white">{a.title}</span><Link href="/admin/agents#ag-appr" className={`${go} shrink-0 text-silver`}>{a.agent}</Link></li>)}</ul>
      )}
      {w.outreach.due.length > 0 && (
        <ul className="mt-6" aria-label="Prospects needing follow-up">{w.outreach.due.map((o) => <li key={o.name} className={row}><span className="min-w-0 truncate text-white">{o.name}</span><span className="shrink-0 text-silver">{o.segment}, {o.status}</span></li>)}</ul>
      )}

      <h2 className="t-sub mt-12">Demand and opportunities</h2>
      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        <Stat label="Winter Collection registrations" value={w.winter.registrations} sub={<Link href="/admin/winter-drop" className={go}>Open demand and order planner</Link>} />
        <Stat label="Strong intent (said yes, definitely)" value={w.winter.strongIntent ?? 0} sub={`${w.winter.withConsent} with marketing consent`} />
        <Stat label="Suppliers with a quote" value={`${w.suppliers.quotes} quotes`} sub={`${w.suppliers.count} suppliers on file`} />
        <Stat label="Running low" value={d.lowStock.length} tone={d.lowStock.length ? "warn" : undefined} sub={<Link href="/admin/inventory" className={go}>Open stock</Link>} />
      </div>
      {w.restock && w.restock.requests > 0 && <p className="mt-4 text-meta text-silver">Restock requests ({w.restock.requests}): {w.restock.top.map(([k, n]) => `${k} ${n}`).join(", ")}. <Link href="/admin/inventory" className={go}>Decide restocks</Link></p>}
      {w.winter.registrations > 0 && <p className="mt-4 text-meta text-silver">Colours: {tally(w.winter.topColours)}. Sizes: {tally(w.winter.topSizes)}. Sources: {tally(w.winter.topSources)}.</p>}

      <h2 className="t-sub mt-12">What the agents did lately</h2>
      {w.recentRuns.length === 0 ? <p className="mt-4 text-meta text-ash">No agent has run recently. Nothing is scheduled until you approve it (Agents, Scheduled work).</p> : (
        <ul className="mt-4" aria-label="Recent agent runs">{w.recentRuns.map((r) => <li key={r.id} className={row}><span className="min-w-0 truncate text-white">{r.agent}: {r.summary ?? r.status}</span><span className="shrink-0 text-silver">{r.status}, {dateShort(r.at)}</span></li>)}</ul>
      )}
      <p className="mt-4 text-meta"><Link href="/admin/agents" className={go}>All agents, schedules and spending limits</Link></p>
    </section>
  );
}

const LABEL: Record<string, string> = { negative_stock: "Negative stock", reserved_exceeds_stock: "More held than in stock", stale_holds: "Old checkout holds not released", paid_order_without_items: "Paid order missing its lines", orders_needing_review: "Orders needing review", sellable_variant_untracked_stock: "On sale without a stock count", sellable_variant_without_sku: "On sale without a SKU" };

export function OverviewScreen({ token }: { token: string }) {
  const { data: d, loading, error, reload } = useAdminGet<Overview>(token, "/api/admin/overview");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {d && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
          <Today d={d} />
          <section aria-labelledby="ov-orders">
            <h2 id="ov-orders" className="t-sub">Orders, {d.window}</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
              <Stat label="Paid orders" value={d.orders.paid} />
              <Stat label="Taken" value={money(d.orders.grossPence)} sub="Before refunds" />
              <Stat label="Refunded" value={money(d.orders.refundedPence)} />
              <Stat label="Net" value={money(d.orders.netPence)} sub="Before costs and card fees" />
            </div>
            {d.sales && (
              <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
                <Stat label="Sales today" value={money(d.sales.today.netPence)} sub={`${d.sales.today.orders} order${d.sales.today.orders === 1 ? "" : "s"}`} />
                <Stat label="Last 7 days" value={money(d.sales.week.netPence)} sub={`${d.sales.week.orders} order${d.sales.week.orders === 1 ? "" : "s"}, net of refunds`} />
                <Stat label="Paid pre-orders" value={d.sales.preorders} sub="Winter Collection, last 30 days" />
                <Stat label="Average order" value={d.sales.aovPence === null ? "None yet" : money(d.sales.aovPence)} />
                <Stat label="Recurring costs" value={money(d.sales.recurringCostsPence)} sub="Active expenses on file; profit needs product costs" />
                <div className="col-span-2"><p className="text-meta text-silver">Selling most (30 days)</p><p className="mt-1 text-ui text-white">{d.sales.topVariants.length ? d.sales.topVariants.map(([k, n]) => `${k} (${n})`).join(", ") : d.sales.topProducts.length ? d.sales.topProducts.map(([k, n]) => `${k} (${n})`).join(", ") : "No sales yet"}</p></div>
              </div>
            )}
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
