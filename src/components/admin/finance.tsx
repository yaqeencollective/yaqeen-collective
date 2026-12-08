"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Save, Stat, Table, Td, field, money, pounds } from "./ui";
import { CATEGORIES, categoryLabel, monthlyEquivalent, type Expense, type LedgerSummary } from "@/lib/finance/expenses";
import type { analyse, inventoryAndPricing } from "@/lib/finance/profit";
import { project, type PlanConfig, type Scenario } from "@/lib/finance/planning";
import type { CostRow } from "@/lib/finance/costs";
import type { attributionReport } from "@/lib/attribution";

type Overview = {
  range: string; period: { from: string; to: string }; asOf: string; result: ReturnType<typeof analyse>; ledger: LedgerSummary;
  inventory: ReturnType<typeof inventoryAndPricing>;
  productCosts: { handle: string; title: string; retailMinPence: number; retailMaxPence: number; current: { landedPence: number; fulfilmentPence: number; source: string } | null; history: number }[];
  plan: { config: PlanConfig }; assumptions: { feeBps: number; feeFixedPence: number; targetMarginPct: number }; vatRegistered: boolean; missingTables: string[]; notes: { expenseCount: number; costRows: number; orderCount: number };
};
type Tab = "overview" | "channels" | "expenses" | "costs" | "plan";
const TABS: [Tab, string][] = [["overview", "Overview"], ["channels", "Channels"], ["expenses", "Expenses"], ["costs", "Product costs"], ["plan", "Plan"]];

/** A concise explanation that works with a keyboard and on touch: the button toggles the text, which is also announced politely. */
function Info({ label, children }: { label: string; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <span className="inline-flex flex-col">
      <button type="button" aria-expanded={on} aria-label={`What does ${label} mean?`} onClick={() => setOn(!on)} className="ml-1.5 inline-flex size-6 items-center justify-center rounded-full border border-line-strong text-fine text-silver hover:text-white">?</button>
      {on && <span role="note" className="mt-2 max-w-xs text-fine text-ash">{children}</span>}
    </span>
  );
}

export function FinanceScreen({ token }: { token: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [range, setRange] = useState("30d");
  const { data, loading, error, reload } = useAdminGet<Overview>(token, `/api/admin/finance?range=${range}`);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <div role="tablist" aria-label="Finance sections" className="-mx-1 flex gap-1 overflow-x-auto">
        {TABS.map(([k, label]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`press min-h-11 shrink-0 rounded-full px-4 text-meta font-medium ${tab === k ? "bg-white text-black" : "text-silver hover:text-white"}`}>{label}</button>)}
      </div>
      <Async loading={loading && !data} error={error} retry={reload}>
        {data && (
          <>
            {data.missingTables.length > 0 && <p role="status" className="max-w-2xl text-meta text-gold">Migration 017 is not applied here yet ({data.missingTables.join(", ")}). Those parts show empty rather than failing.</p>}
            {tab === "overview" && <OverviewTab d={data} range={range} setRange={setRange} go={setTab} />}
            {tab === "channels" && <ChannelsTab token={token} range={range} setRange={setRange} />}
            {tab === "expenses" && <ExpensesTab d={data} token={token} reload={reload} />}
            {tab === "costs" && <CostsTab d={data} token={token} reload={reload} />}
            {tab === "plan" && <PlanTab d={data} token={token} reload={reload} />}
          </>
        )}
      </Async>
    </div>
  );
}

type Attr = { period: { from: string; to: string }; report: ReturnType<typeof attributionReport>; analyticsEvents: number; analyticsOn: boolean };
function ChannelsTab({ token, range, setRange }: { token: string; range: string; setRange: (r: string) => void }) {
  const { data, loading, error, reload } = useAdminGet<Attr>(token, `/api/admin/attribution?range=${range === "month" ? "30d" : range}`);
  return (
    <Async loading={loading && !data} error={error} retry={reload}>
      {data && (() => {
        const r = data.report;
        return (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
            <section aria-labelledby="ch-h">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div><h2 id="ch-h" className="t-sub">Where sales come from</h2><p className="mt-2 max-w-2xl text-meta text-silver">Revenue is read from paid Stripe orders only. Visits and funnel steps come from visitors who accepted analytics. {dateShort(data.period.from)} to {dateShort(data.period.to)}.</p></div>
                <label className="grid gap-1 text-meta text-silver">Period<select value={range === "month" ? "30d" : range} onChange={(e) => setRange(e.target.value)} className={field}><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="12m">Last 12 months</option></select></label>
              </div>
              {!data.analyticsOn && <p role="status" className="mt-4 max-w-2xl text-meta text-gold">Analytics is switched off, so no visits are recorded. Orders below can still be attributed only if their checkout carried tags, which also needs analytics on.</p>}
              <p role="note" className="mt-4 max-w-2xl text-fine text-ash">{r.caveats[0]}</p>
              <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Recorded visits" value={r.totals.sessions} />
                <Stat label="Paid orders" value={r.totals.orders} sub={`${r.totals.attributedOrders} attributed`} />
                <Stat label={<>Unattributed<Info label="unattributed orders">Paid orders with no campaign record: the visitor declined analytics, arrived with no tags, or switched device. They are real sales; their source is unknown.</Info></>} value={r.unattributed.orders} sub={r.unattributed.sharePct === null ? undefined : `${r.unattributed.sharePct}% of orders, ${money(r.unattributed.netPence)}`} />
                <Stat label={<>Cost per order<Info label="cost per order">{r.acquisition.basis}</Info></>} value={r.acquisition.costPerOrderPence === null ? "No spend recorded" : money(r.acquisition.costPerOrderPence)} sub={`${money(r.acquisition.marketingPence)} marketing, ${money(r.acquisition.commissionsPence)} commission`} />
              </div>
            </section>
            <section aria-labelledby="ch-t">
              <h2 id="ch-t" className="t-sub">By channel</h2>
              {r.channels.length === 0 ? <div className="mt-4"><Empty>No visits or orders in this period yet.</Empty></div> : (
                <div className="mt-6"><Table caption="Visits, orders and revenue by channel" head={["Channel", "Visits", "Viewed a product", "Added to bag", "Started checkout", "Orders", "Net revenue", "Conversion"]}>
                  {r.channels.map((c) => <tr key={c.channel}><Td className="text-white">{c.channel}</Td><Td className="tabular">{c.sessions}</Td><Td className="tabular">{c.productViews}</Td><Td className="tabular">{c.addToBag}</Td><Td className="tabular">{c.checkouts}</Td><Td className="tabular">{c.orders}</Td><Td className="tabular">{money(c.netPence)}</Td><Td className="tabular">{c.conversionPct === null ? "–" : `${c.conversionPct}%`}</Td></tr>)}
                </Table></div>
              )}
            </section>
            {r.creators.length > 0 && <section aria-labelledby="ch-c"><h2 id="ch-c" className="t-sub">Creator sales</h2><div className="mt-6"><Table caption="Orders credited to creators" head={["Creator", "Orders", "Net revenue"]}>{r.creators.map((c) => <tr key={c.code}><Td className="text-white">{c.code}</Td><Td className="tabular">{c.orders}</Td><Td className="tabular">{money(c.netPence)}</Td></tr>)}</Table></div></section>}
            {r.campaigns.length > 0 && <section aria-labelledby="ch-k"><h2 id="ch-k" className="t-sub">Campaign sales</h2><div className="mt-6"><Table caption="Orders by campaign and content" head={["Campaign", "Content", "Orders", "Net revenue"]}>{r.campaigns.map((c) => <tr key={`${c.campaign}-${c.content}`}><Td className="text-white">{c.campaign}</Td><Td>{c.content ?? "–"}</Td><Td className="tabular">{c.orders}</Td><Td className="tabular">{money(c.netPence)}</Td></tr>)}</Table></div></section>}
          </div>
        );
      })()}
    </Async>
  );
}

function OverviewTab({ d, range, setRange, go }: { d: Overview; range: string; setRange: (r: string) => void; go: (t: Tab) => void }) {
  const r = d.result; const p = r.profit;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <section aria-labelledby="fin-rev">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h2 id="fin-rev" className="t-sub">Revenue</h2><p className="mt-2 max-w-2xl text-meta text-silver">What customers paid for goods and delivery. This is not profit and it is not cash in the bank. {dateShort(d.period.from)} to {dateShort(d.period.to)}.</p></div>
          <label className="grid gap-1 text-meta text-silver">Period<select value={range} onChange={(e) => setRange(e.target.value)} className={field}><option value="30d">Last 30 days</option><option value="month">This month</option><option value="90d">Last 90 days</option><option value="12m">Last 12 months</option></select></label>
        </div>
        {r.revenue.paidOrders === 0 ? <div className="mt-6"><Empty>No paid orders in this period. Test orders are never counted{r.revenue.testOrdersExcluded ? ` (${r.revenue.testOrdersExcluded} excluded)` : ""}.</Empty></div> : (
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={<>Net product sales<Info label="net product sales">Product sales after discounts and refunds. Delivery income is shown separately.</Info></>} value={money(r.revenue.netProductSalesPence)} sub={`${money(r.revenue.grossProductPence)} gross, ${money(r.revenue.discountsPence)} discounts, ${money(r.revenue.refundsPence)} refunds`} />
            <Stat label="Delivery income" value={money(r.revenue.shippingIncomePence)} />
            <Stat label="Paid orders" value={r.revenue.paidOrders} sub={r.revenue.testOrdersExcluded ? `${r.revenue.testOrdersExcluded} test orders excluded` : undefined} />
            <Stat label={<>Average order<Info label="average order value">Total received per paid order, including delivery, after discounts and refunds.</Info></>} value={money(r.revenue.avgOrderPence)} />
          </div>
        )}
      </section>

      <section aria-labelledby="fin-profit">
        <h2 id="fin-profit" className="t-sub">Profit<Info label="profit">Revenue less the costs of earning it. It is only shown when every product sold has a recorded cost. Otherwise it is incomplete and shown as such.</Info></h2>
        {p.status === "no_sales" && <p className="mt-4 text-meta text-silver">Nothing sold in this period, so there is nothing to calculate.</p>}
        {p.status === "incomplete" && (
          <div className="mt-4 max-w-2xl border border-line p-5" role="status">
            <p className="text-row text-white">Profit is incomplete</p>
            <p className="mt-2 text-meta text-silver">{p.missingCost.length} product{p.missingCost.length === 1 ? " has" : "s have"} no recorded cost, so gross profit, contribution and operating profit are not shown. Costs recorded so far: {money(p.knownCostsPence)}. That figure is not a profit.</p>
            <ul className="mt-3 text-meta text-silver">{p.missingCost.slice(0, 6).map((m) => <li key={m.handle}>{m.handle} ({m.units} sold)</li>)}</ul>
            <button type="button" onClick={() => go("costs")} className={btn("outline", "sm", "mt-4")}>Enter product costs</button>
          </div>
        )}
        {p.status === "complete" && (
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={<>Gross profit<Info label="gross profit">Net product sales less what the goods cost to land (supplier cost, shipping, duty, non-recoverable tax, customs).</Info></>} value={money(p.grossProfitPence)} />
            <Stat label={<>Contribution<Info label="contribution profit">Sales plus delivery income, less goods, card fees, packaging, delivery cost, creator commission and marketing. What each period contributes toward fixed costs.</Info></>} value={money(p.contributionPence)} />
            <Stat label={<>Net operating profit<Info label="net operating profit">Contribution less recurring operating costs such as hosting and software. Stock purchases are not a cost until sold.</Info></>} value={money(p.netOperatingPence)} tone={p.netOperatingPence !== null && p.netOperatingPence < 0 ? "warn" : undefined} />
            <Stat label="Operating costs" value={money(p.operatingPence)} />
          </div>
        )}
        {p.status !== "no_sales" && (
          <div className="mt-8"><Table caption="Costs in this period" head={["Cost", "Amount", "Basis"]}>
            <tr><Td className="text-white">Goods sold</Td><Td className="tabular">{money(p.cogsPence)}</Td><Td className="text-ash">{p.coverage.costedLines}/{p.coverage.lines} sold lines costed{p.coverage.estimatedFromQuote ? `, ${p.coverage.estimatedFromQuote} from a launch quote` : ""}</Td></tr>
            <tr><Td className="text-white">Card fees</Td><Td className="tabular">{money(p.paymentFeesPence)}</Td><Td className="text-ash">Estimated from your fee settings. Stripe&apos;s actual fees are not available to the app.</Td></tr>
            <tr><Td className="text-white">Packaging</Td><Td className="tabular">{money(p.packagingPence)}</Td><Td className="text-ash">{p.packagingFromEstimate ? "Per-order estimate" : "Recorded expenses"}</Td></tr>
            <tr><Td className="text-white">Delivery cost</Td><Td className="tabular">{money(p.deliveryPence)}</Td><Td className="text-ash">{p.deliveryFromEstimate ? "Per-order estimate" : "Recorded expenses"}</Td></tr>
            <tr><Td className="text-white">Creator commission</Td><Td className="tabular">{money(p.commissionsPence)}</Td><Td className="text-ash">Accrued at agreed rates. Nothing is paid automatically.</Td></tr>
            <tr><Td className="text-white">Marketing</Td><Td className="tabular">{money(p.marketingPence)}</Td><Td className="text-ash">Marketing, advertising and gifting expenses</Td></tr>
          </Table></div>
        )}
      </section>

      <section aria-labelledby="fin-cash">
        <h2 id="fin-cash" className="t-sub">Cash movement<Info label="cash flow">Money moving in and out. Stock purchases are cash out when paid, even though they are not a profit-and-loss cost until sold.</Info></h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">{r.cash.note} Payout timing from Stripe is not available here.</p>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Paid by customers" value={money(r.cash.inPence)} />
          <Stat label="Refunded" value={money(r.cash.refundsOutPence)} />
          <Stat label="Expenses paid" value={money(r.cash.expensesOutPence)} sub="From the expense ledger" />
          <Stat label="Net movement" value={money(r.cash.netPence)} tone={r.cash.netPence < 0 ? "warn" : undefined} />
        </div>
      </section>

      <section aria-labelledby="fin-products">
        <h2 id="fin-products" className="t-sub">Products</h2>
        {r.products.all.length === 0 ? <div className="mt-4"><Empty>No product sales in this period.</Empty></div> : (
          <div className="mt-6"><Table caption="Product performance" head={["Product", "Units", "Revenue", "Contribution", "Margin"]}>
            {r.products.all.sort((a, b) => b.revenuePence - a.revenuePence).slice(0, 12).map((x) => <tr key={x.handle}><Td className="text-white">{x.title}</Td><Td className="tabular">{x.units}</Td><Td className="tabular">{money(x.revenuePence)}</Td><Td className="tabular">{x.costComplete ? money(x.contributionPence) : "Cost missing"}</Td><Td className="tabular">{x.marginPct === null ? "–" : `${x.marginPct}%`}</Td></tr>)}
          </Table></div>
        )}
        {r.products.lowMargin.length > 0 && <p className="mt-4 text-meta text-gold">Below your margin target: {r.products.lowMargin.map((x) => x.title).join(", ")}.</p>}
      </section>

      <section aria-labelledby="fin-channels">
        <h2 id="fin-channels" className="t-sub">By acquisition channel<Info label="attribution">Where first-party records say an order came from. Attribution is never perfect: orders with no record are shown as Unattributed.</Info></h2>
        {r.channels.length === 0 ? <div className="mt-4"><Empty>No orders yet.</Empty></div> : (
          <div className="mt-6"><Table caption="Revenue by channel" head={["Channel", "Orders", "Net received"]}>{r.channels.map((c) => <tr key={c.channel}><Td className="text-white">{c.channel}</Td><Td className="tabular">{c.orders}</Td><Td className="tabular">{money(c.netPence)}</Td></tr>)}</Table></div>
        )}
      </section>

      <section aria-labelledby="fin-stock">
        <h2 id="fin-stock" className="t-sub">Stock and pricing</h2>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={<>Stock value<Info label="stock value">Counted units multiplied by landed cost. Uncounted variants are not valued, and are not for sale.</Info></>} value={money(d.inventory.stockValuePence)} sub={`${d.inventory.countedUnits} counted units`} />
          <Stat label="Uncounted variants" value={d.inventory.uncountedVariants} sub="Unavailable until counted" />
          <Stat label="Counted without a cost" value={d.inventory.countedVariantsMissingCost} />
          <Stat label="Pricing review" value={d.inventory.needsPricingReview.length} sub="Margin below your target" />
        </div>
        {d.inventory.missingCost.length > 0 && <p className="mt-6 max-w-2xl text-meta text-silver">{new Set(d.inventory.missingCost.map((m) => m.handle)).size} products have no recorded cost yet. <button type="button" onClick={() => go("costs")} className="underline underline-offset-4 hover:text-white">Enter costs</button></p>}
      </section>
    </div>
  );
}

const BLANK = { id: "", name: "", category: "software", amount: "", frequency: "monthly", paidOn: "", nextRenewal: "", merchant: "", notes: "", receiptUrl: "", status: "active", cancelledOn: "" };

function ExpensesTab({ d, token, reload }: { d: Overview; token: string; reload: () => void }) {
  const list = useAdminGet<{ expenses: Expense[] }>(token, "/api/admin/expenses");
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const [hist, setHist] = useState<{ id: string; rows: { action: string; actor: string; created_at: string; detail: Record<string, unknown> }[] } | null>(null);
  const L = d.ledger;
  const edit = (e: Expense) => { setF({ id: e.id ?? "", name: e.name, category: e.category, amount: pounds(e.amountPence), frequency: e.frequency, paidOn: e.paidOn, nextRenewal: e.nextRenewal ?? "", merchant: e.merchant ?? "", notes: e.notes ?? "", receiptUrl: e.receiptUrl ?? "", status: e.status, cancelledOn: e.cancelledOn ?? "" }); setMsg(""); window.scrollTo({ top: 0, behavior: "smooth" }); };
  async function save() {
    setBusy(true); setMsg("");
    const body = { ...f, nextRenewal: f.nextRenewal || null, cancelledOn: f.status === "cancelled" ? f.cancelledOn : null };
    const r = await adminFetch(token, "/api/admin/expenses", { method: f.id ? "PUT" : "POST", body });
    setBusy(false);
    if (!r.ok) { setMsg(r.data.error ?? "Could not save."); return; }
    setMsg("Saved."); setF(BLANK); list.reload(); reload();
  }
  async function csv() {
    const res = await fetch("/api/admin/expenses?format=csv", { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { setMsg("Could not export."); return; }
    const url = URL.createObjectURL(await res.blob()); const a = document.createElement("a"); a.href = url; a.download = "yaqeen-expenses.csv"; a.click(); URL.revokeObjectURL(url);
  }
  async function history(id: string) { const r = await adminFetch<{ history: { action: string; actor: string; created_at: string; detail: Record<string, unknown> }[] }>(token, `/api/admin/expenses?history=${id}`); if (r.ok) setHist({ id, rows: r.data.history }); }
  const all = list.data?.expenses ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <section aria-labelledby="exp-sum">
        <h2 id="exp-sum" className="t-sub">Expenses</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Everything you pay to run the business, in one place. Only amounts you enter are shown. Nothing is imported or estimated.</p>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={<>Monthly running cost<Info label="monthly running cost">Active monthly expenses plus annual expenses divided by twelve. One-off costs are not included.</Info></>} value={money(L.monthlyRecurringPence)} sub={`${L.activeRecurring} recurring`} />
          <Stat label="Annualised" value={money(L.annualisedRecurringPence)} />
          <Stat label="Paid this month" value={money(L.thisMonthPence)} sub="Recurring and one-off" />
          <Stat label="Paid, last 12 months" value={money(L.last12MonthsPence)} />
        </div>
        {L.renewals.length > 0 && <div className="mt-8"><Table caption="Upcoming renewals" head={["Renews", "Expense", "Amount"]}>{L.renewals.map((x) => <tr key={`${x.id}-${x.on}`}><Td className="text-white">{dateShort(x.on)} <span className="text-ash">({x.daysAway === 0 ? "today" : `in ${x.daysAway} days`})</span></Td><Td>{x.name}</Td><Td className="tabular">{money(x.amountPence)}</Td></tr>)}</Table></div>}
        {L.byCategory.length > 0 && <div className="mt-8"><Table caption="Cost by category" head={["Category", "Monthly", "Paid in last 12 months"]}>{L.byCategory.map((c) => <tr key={c.category}><Td className="text-white">{c.label}</Td><Td className="tabular">{money(c.monthlyPence)}</Td><Td className="tabular">{money(c.last12Pence)}</Td></tr>)}</Table></div>}
        {L.cancelledSavingPence > 0 && <p className="mt-4 text-meta text-silver">Cancelled services save {money(L.cancelledSavingPence)} a month.</p>}
      </section>

      <section aria-labelledby="exp-form">
        <h2 id="exp-form" className="t-sub">{f.id ? "Edit expense" : "Add an expense"}</h2>
        <form className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="Name"><input value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} /></Field>
          <Field label="Category"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className={field}>{CATEGORIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></Field>
          <Field label="Amount (£)" hint="Pounds. For a foreign-currency bill, enter what your bank charged."><input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={field} /></Field>
          <Field label="How often"><select value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })} className={field}><option value="monthly">Monthly</option><option value="annual">Annual</option><option value="one_off">One-off</option></select></Field>
          <Field label="Payment date" hint="The first or latest payment. Recurring dates continue from here."><input type="date" value={f.paidOn} onChange={(e) => setF({ ...f, paidOn: e.target.value })} className={field} /></Field>
          <Field label="Next renewal (optional)"><input type="date" value={f.nextRenewal} onChange={(e) => setF({ ...f, nextRenewal: e.target.value })} className={field} /></Field>
          <Field label="Supplier or merchant"><input value={f.merchant} maxLength={120} onChange={(e) => setF({ ...f, merchant: e.target.value })} className={field} /></Field>
          <Field label="Receipt link (optional)" hint="An https link to the receipt you keep elsewhere"><input value={f.receiptUrl} onChange={(e) => setF({ ...f, receiptUrl: e.target.value })} className={field} /></Field>
          <Field label="Notes"><input value={f.notes} maxLength={1000} onChange={(e) => setF({ ...f, notes: e.target.value })} className={field} /></Field>
          <Field label="Status"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={field}><option value="active">Active</option><option value="cancelled">Cancelled</option></select></Field>
          {f.status === "cancelled" && <Field label="Cancelled on"><input type="date" value={f.cancelledOn} onChange={(e) => setF({ ...f, cancelledOn: e.target.value })} className={field} /></Field>}
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2"><Save busy={busy} msg={msg} onClick={() => void save()} label={f.id ? "Save changes" : "Add expense"} />{f.id && <button type="button" onClick={() => { setF(BLANK); setMsg(""); }} className={btn("outline", "sm")}>Cancel edit</button>}</div>
        </form>
      </section>

      <section aria-labelledby="exp-list">
        <div className="flex flex-wrap items-center justify-between gap-4"><h2 id="exp-list" className="t-sub">Ledger</h2><button type="button" onClick={() => void csv()} className={btn("outline", "sm")}>Download CSV</button></div>
        <Async loading={list.loading} error={list.error} retry={list.reload}>
          {all.length === 0 ? <div className="mt-4"><Empty>No expenses recorded yet. Add the first one above.</Empty></div> : (
            <div className="mt-6"><Table caption="All expenses" head={["Paid", "Expense", "Category", "Amount", "Monthly", "Status", ""]}>
              {all.map((e) => <tr key={e.id}><Td className="whitespace-nowrap">{dateShort(e.paidOn)}</Td><Td className="text-white">{e.name}{e.merchant ? <span className="block text-fine text-ash">{e.merchant}</span> : null}</Td><Td>{categoryLabel(e.category)}</Td><Td className="tabular">{money(e.amountPence)} <span className="text-ash">{e.frequency === "one_off" ? "once" : e.frequency}</span></Td><Td className="tabular">{money(monthlyEquivalent(e))}</Td><Td>{e.status === "cancelled" ? `Cancelled ${dateShort(e.cancelledOn)}` : "Active"}</Td>
                <Td><div className="flex gap-1"><button type="button" onClick={() => edit(e)} aria-label={`Edit ${e.name}`} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Edit</button><button type="button" onClick={() => void history(e.id!)} aria-label={`History of ${e.name}`} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">History</button></div></Td></tr>)}
            </Table></div>
          )}
        </Async>
        {hist && <div className="mt-6 max-w-2xl border border-line p-5"><p className="text-row text-white">Change history</p>{hist.rows.length === 0 ? <p className="mt-2 text-meta text-silver">No changes recorded.</p> : <ul className="mt-3 grid gap-2 text-meta text-silver">{hist.rows.map((h, i) => <li key={i}>{new Date(h.created_at).toLocaleString("en-GB")}: {h.action.replace("expense.", "")}</li>)}</ul>}<button type="button" onClick={() => setHist(null)} className={btn("outline", "sm", "mt-4")}>Close</button></div>}
      </section>
    </div>
  );
}

const COST_BLANK = { productHandle: "", variantSku: "", effectiveFrom: "", supplier: "", currency: "GBP", fx: "1", intl: "", duty: "", tax: "", customs: "", packaging: "", delivery: "", wholesale: "", note: "" };
const toP = (s: string) => (s.trim() === "" ? 0 : Math.round(Number(s) * 100));

function CostsTab({ d, token, reload }: { d: Overview; token: string; reload: () => void }) {
  const [f, setF] = useState(COST_BLANK);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const [hist, setHist] = useState<{ handle: string; rows: (CostRow & { landedPence: number })[] } | null>(null);
  const [target, setTarget] = useState(String(d.assumptions.targetMarginPct));
  const landed = Math.round(toP(f.supplier) * (Number(f.fx) || 0)) + toP(f.intl) + toP(f.duty) + toP(f.tax) + toP(f.customs);
  async function save() {
    setBusy(true); setMsg("");
    const body = { productHandle: f.productHandle, variantSku: f.variantSku || null, effectiveFrom: f.effectiveFrom, supplierUnitMinor: toP(f.supplier), purchaseCurrency: f.currency, fxRate: Number(f.fx), intlShippingPence: toP(f.intl), dutyPence: toP(f.duty), irrecoverableTaxPence: toP(f.tax), customsPence: toP(f.customs), packagingPence: toP(f.packaging), deliveryPence: toP(f.delivery), wholesalePence: f.wholesale.trim() === "" ? null : toP(f.wholesale), note: f.note || null };
    const r = await adminFetch(token, "/api/admin/costs", { method: "POST", body });
    setBusy(false);
    if (!r.ok) { setMsg(r.data.error ?? "Could not save."); return; }
    setMsg("Saved."); setF(COST_BLANK); reload();
  }
  async function history(handle: string) { const r = await adminFetch<{ costs: (CostRow & { landedPence: number })[] }>(token, `/api/admin/costs?product=${handle}`); if (r.ok) setHist({ handle, rows: r.data.costs }); }
  const tgt = Number(target) || 0;
  const missing = d.productCosts.filter((p) => !p.current);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-14">
      <section aria-labelledby="cost-list">
        <h2 id="cost-list" className="t-sub">Product costs</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Landed cost is what one unit costs by the time it is in your hands: supplier price at the exchange rate you used, plus shipping, duty, non-recoverable tax and customs. A change of price is a new row from a date, so past orders keep the cost that applied then.</p>
        {missing.length > 0 && <p role="status" className="mt-4 max-w-2xl text-meta text-gold">{missing.length} of {d.productCosts.length} products have no recorded cost. Profit for them is shown as incomplete.</p>}
        <div className="mt-4 flex items-end gap-3"><Field label="Margin target (%)"><input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} className={`${field} max-w-28`} /></Field><p className="pb-3 text-fine text-ash">Only highlights products. It never changes a price.</p></div>
        <div className="mt-6"><Table caption="Cost and margin by product" head={["Product", "Retail", "Landed cost", "Packing and delivery", "Margin", "", ]}>
          {d.productCosts.map((p) => {
            const retail = p.retailMinPence; const c = p.current;
            const contribution = c ? retail - c.landedPence - c.fulfilmentPence - Math.round((retail * d.assumptions.feeBps) / 10_000) - d.assumptions.feeFixedPence : null;
            const margin = contribution !== null && retail > 0 ? Math.round((contribution / retail) * 1000) / 10 : null;
            return <tr key={p.handle}><Td className="text-white">{p.title}{c?.source === "launch_quote" && <span className="block text-fine text-ash">From a launch quote</span>}</Td><Td className="tabular">{p.retailMinPence === p.retailMaxPence ? money(p.retailMinPence) : `${money(p.retailMinPence)} to ${money(p.retailMaxPence)}`}</Td><Td className="tabular">{c ? money(c.landedPence) : "Missing"}</Td><Td className="tabular">{c ? money(c.fulfilmentPence) : "–"}</Td><Td className={`tabular ${margin !== null && margin < tgt ? "text-gold" : ""}`}>{margin === null ? "–" : `${margin}%`}{margin !== null && margin < tgt ? " review" : ""}</Td><Td><div className="flex gap-1"><button type="button" onClick={() => setF({ ...COST_BLANK, productHandle: p.handle })} aria-label={`Add a cost for ${p.title}`} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">{c ? "Update" : "Add"}</button>{p.history > 0 && <button type="button" onClick={() => void history(p.handle)} aria-label={`Cost history of ${p.title}`} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">History</button>}</div></Td></tr>;
          })}
        </Table></div>
        <p className="mt-3 max-w-2xl text-fine text-ash">Margin here is the lowest retail price less landed cost, packing, delivery and an estimated card fee. It is an estimate until real costs are entered.</p>
        {hist && <div className="mt-6 max-w-2xl border border-line p-5"><p className="text-row text-white">{hist.handle}: cost history</p><ul className="mt-3 grid gap-2 text-meta text-silver">{hist.rows.map((c) => <li key={c.id}>From {dateShort(c.effectiveFrom)}{c.variantSku ? ` (${c.variantSku})` : ""}: landed {money(c.landedPence)}, supplier {(c.supplierUnitMinor / 100).toFixed(2)} {c.purchaseCurrency}</li>)}</ul><button type="button" onClick={() => setHist(null)} className={btn("outline", "sm", "mt-4")}>Close</button></div>}
      </section>

      <section aria-labelledby="cost-form">
        <h2 id="cost-form" className="t-sub">Record a cost</h2>
        <form className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field label="Product"><select value={f.productHandle} onChange={(e) => setF({ ...f, productHandle: e.target.value })} className={field}><option value="">Choose…</option>{d.productCosts.map((p) => <option key={p.handle} value={p.handle}>{p.title}</option>)}</select></Field>
          <Field label="Variant SKU (optional)" hint="Leave empty to apply to every size and colour"><input value={f.variantSku} onChange={(e) => setF({ ...f, variantSku: e.target.value })} className={field} /></Field>
          <Field label="Applies from"><input type="date" value={f.effectiveFrom} onChange={(e) => setF({ ...f, effectiveFrom: e.target.value })} className={field} /></Field>
          <Field label="Supplier cost per unit"><input inputMode="decimal" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} className={field} /></Field>
          <Field label="Currency"><input value={f.currency} maxLength={3} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase(), fx: e.target.value.toUpperCase() === "GBP" ? "1" : f.fx })} className={field} /></Field>
          <Field label="Exchange rate used" hint="Pounds for 1 unit of that currency. 1 for GBP."><input inputMode="decimal" value={f.fx} onChange={(e) => setF({ ...f, fx: e.target.value })} className={field} /></Field>
          <Field label="International shipping per unit (£)"><input inputMode="decimal" value={f.intl} onChange={(e) => setF({ ...f, intl: e.target.value })} className={field} /></Field>
          <Field label="Import duty per unit (£)"><input inputMode="decimal" value={f.duty} onChange={(e) => setF({ ...f, duty: e.target.value })} className={field} /></Field>
          <Field label="Non-recoverable tax per unit (£)" hint="Supplier or import VAT you cannot reclaim while unregistered"><input inputMode="decimal" value={f.tax} onChange={(e) => setF({ ...f, tax: e.target.value })} className={field} /></Field>
          <Field label="Customs clearance per unit (£)"><input inputMode="decimal" value={f.customs} onChange={(e) => setF({ ...f, customs: e.target.value })} className={field} /></Field>
          <Field label="Packaging per unit (£)"><input inputMode="decimal" value={f.packaging} onChange={(e) => setF({ ...f, packaging: e.target.value })} className={field} /></Field>
          <Field label="Domestic delivery per unit (£)"><input inputMode="decimal" value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value })} className={field} /></Field>
          <Field label="Wholesale price (£, optional)"><input inputMode="decimal" value={f.wholesale} onChange={(e) => setF({ ...f, wholesale: e.target.value })} className={field} /></Field>
          <Field label="Note"><input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} className={field} /></Field>
          <p className="text-meta text-silver sm:col-span-2" aria-live="polite">Landed cost: {f.supplier ? money(landed) : "enter the supplier cost"}</p>
          <div className="sm:col-span-2"><Save busy={busy} msg={msg} onClick={() => void save()} label="Record cost" /></div>
        </form>
      </section>
    </div>
  );
}

const SC: Scenario["name"][] = ["conservative", "realistic", "ambitious"];
function PlanTab({ d, token, reload }: { d: Overview; token: string; reload: () => void }) {
  const [plan, setPlan] = useState<PlanConfig>(d.plan.config);
  const [which, setWhich] = useState<Scenario["name"]>("realistic");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const s = plan.scenarios[which]; const r = project(s);
  const set = (k: keyof Scenario, v: number) => setPlan({ ...plan, scenarios: { ...plan.scenarios, [which]: { ...s, [k]: v } } });
  const num = (k: keyof Scenario, label: string, money_ = false, hint?: string) => (
    <Field label={label} hint={hint}><input inputMode="decimal" value={money_ ? ((s[k] as number) / 100).toString() : (s[k] as number).toString()} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) set(k, money_ ? Math.round(n * 100) : n); }} className={field} /></Field>
  );
  async function save() { setBusy(true); setMsg(""); const x = await adminFetch(token, "/api/admin/finance", { method: "PUT", body: { plan } }); setBusy(false); setMsg(x.ok ? "Saved." : x.data.error ?? "Could not save."); if (x.ok) reload(); }
  const actual = d.result.revenue;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12">
      <section aria-labelledby="plan-h">
        <h2 id="plan-h" className="t-sub">Planning</h2>
        <p role="note" className="mt-2 max-w-2xl text-meta text-silver">Everything on this tab comes from assumptions you type. These are not forecasts or promises, and they are kept apart from the results in Overview.{plan.updatedOn ? ` Assumptions last saved ${dateShort(plan.updatedOn)}.` : " The starting numbers are placeholders: replace each with your own."}</p>
        <div role="tablist" aria-label="Scenario" className="mt-6 flex gap-1">{SC.map((k) => <button key={k} role="tab" type="button" aria-selected={which === k} onClick={() => setWhich(k)} className={`press min-h-11 rounded-full px-4 text-meta font-medium capitalize ${which === k ? "bg-white text-black" : "text-silver hover:text-white"}`}>{k}</button>)}</div>
        <div className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
          {num("visitorsPerMonth", "Website visitors a month")}{num("conversionPct", "Conversion rate (%)")}{num("avgOrderPence", "Average order (£)", true)}{num("cogsPct", "Product cost (% of sales)")}
          {num("variableCostPct", "Fees, packing and delivery (% of sales)")}{num("marketingBudgetPence", "Marketing budget a month (£)", true)}{num("creatorGiftingPence", "Creator gifting a month (£)", true)}{num("wholesaleRevenuePence", "Wholesale revenue a month (£)", true)}
          {num("wholesaleMarginPct", "Wholesale margin (%)")}{num("fixedCostsPence", "Operating costs a month (£)", true, `Your ledger shows ${money(d.ledger.monthlyRecurringPence)}`)}{num("purchasingBudgetPence", "Stock purchasing budget (£)", true)}{num("targetProfitPence", "Monthly profit target (£)", true)}{num("targetRevenuePence", "Monthly revenue target (£)", true)}
        </div>
        <div className="mt-6"><Save busy={busy} msg={msg} onClick={() => void save()} label="Save assumptions" /></div>
      </section>
      <section aria-labelledby="plan-r">
        <h2 id="plan-r" className="t-sub">What these assumptions imply</h2>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Orders a month" value={r.orders} sub={`${r.marginPct}% margin after product and variable costs`} />
          <Stat label={<>Profit a month<Info label="profit a month">Margin on retail and wholesale sales, less marketing, gifting and operating costs.</Info></>} value={money(r.profitPence)} tone={r.profitPence < 0 ? "warn" : undefined} sub={`${money(r.annualisedProfitPence)} a year if sustained`} />
          <Stat label={<>Break-even<Info label="break-even">The retail sales needed so that margin covers marketing and operating costs.</Info></>} value={r.breakEvenRevenuePence === null ? "No margin" : money(r.breakEvenRevenuePence)} sub={r.breakEvenOrders === null ? undefined : `${r.breakEvenOrders} orders a month`} />
          <Stat label="Stock to buy" value={money(r.inventoryPurchasingNeedPence)} sub={r.purchasingWithinBudget === null ? "No purchasing budget set" : r.purchasingWithinBudget ? "Within your budget" : "Over your budget"} tone={r.purchasingWithinBudget === false ? "warn" : undefined} />
          {s.targetProfitPence > 0 && <Stat label="Sales needed for your profit target" value={r.requiredRevenueForTargetPence === null ? "–" : money(r.requiredRevenueForTargetPence)} sub={r.requiredOrdersForTarget === null ? undefined : `${r.requiredOrdersForTarget} orders a month`} />}
          {r.customerAcquisitionCostPence !== null && <Stat label="Acquisition cost per order" value={money(r.customerAcquisitionCostPence)} />}
          <Stat label="Annualised sales" value={money(r.annualisedRevenuePence)} sub="Assumption, not a forecast" />
        </div>
        <p className="mt-8 max-w-2xl text-meta text-silver">Actual, for comparison: {actual.paidOrders} paid orders and {money(actual.netProductSalesPence)} net product sales in the selected period of Overview.</p>
      </section>
    </div>
  );
}

export function FinanceApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <FinanceScreen token={token} />}</AdminScreen>;
}
