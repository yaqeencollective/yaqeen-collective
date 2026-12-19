"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Save, Stat, Table, Td, field, money, pounds, toPence } from "./ui";
import { CHANNEL_LABEL, type Assessment, type Channel, type VatConfig } from "@/lib/vat-monitor";

type LedgerRow = { id: string; channel: Channel; external_ref: string; sold_on: string; amount_pence: number; treatment: string; note: string | null; source: string };
type Data = { config: VatConfig; assessment: Assessment; counts: { orders: number; historical: number; ledger: number }; notes: { testOrdersExcluded: number; historicalUncertain: number; historicalNonGbp: number }; ledger: LedgerRow[] };

const EXAMPLE = "2026-03-14, tiktok_shop, TT-2026-03-14, \"1,234.50\"\n14/03/2026, in_person, market-14-mar, 312.00, standard, Brick Lane market\n2026-03-15, wholesale, INV-77, -120.00, standard, credit note";

export function VatScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/vat");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
          <Status d={data} />
          <Channels a={data.assessment} />
          <MonthEnds a={data.assessment} cfg={data.config} />
          <Future d={data} token={token} reload={reload} />
          <Quality d={data} />
          <Ledger d={data} token={token} reload={reload} />
          <Thresholds cfg={data.config} token={token} reload={reload} />
        </div>
      )}
    </Async>
  );
}

function Status({ d }: { d: Data }) {
  const { assessment: a, config: c } = d;
  const pct = Math.min(100, Math.max(0, a.percentOfThreshold));
  const headline = a.state === "over" ? "Over the threshold: speak to your accountant or HMRC now" : a.state === "warning" ? `${a.level?.label}: keep watching` : "Clear";
  return (
    <section aria-labelledby="vat-status">
      <h2 id="vat-status" className="t-sub">{c.registered ? "VAT-registered" : "Not VAT-registered"}</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">An early-warning view of taxable turnover over the last 12 months. It never registers the business and never switches VAT on. It is not tax advice: confirm with your accountant or HMRC. Thresholds last checked {dateShort(c.verifiedOn)} against GOV.UK.</p>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Last 12 months" value={money(a.trailing12Pence)} sub={`${a.percentOfThreshold}% of ${money(c.registrationThresholdPence)}`} tone={a.state === "clear" ? undefined : "warn"} />
        <Stat label={a.headroomPence >= 0 ? "Headroom" : "Over by"} value={money(Math.abs(a.headroomPence))} sub={a.runRate.monthsToThreshold !== null ? `About ${a.runRate.monthsToThreshold} months at the last 3 months' pace` : "Based on the last 3 months"} />
        <Stat label="Last 30 days" value={money(a.last30Pence)} sub="Taxable sales, all channels" />
        <Stat label="Status" value={a.state === "clear" ? "Clear" : a.state === "warning" ? a.level?.label ?? "Warning" : "Over"} sub={headline} tone={a.state === "clear" ? undefined : "warn"} />
      </div>
      <div className="mt-8" role="progressbar" aria-label="Last 12 months against the VAT threshold" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div className="relative h-2 w-full bg-white/10"><div className="absolute inset-y-0 left-0 bg-white" style={{ width: `${pct}%` }} />
          {a.levels.map((l) => <span key={l.atPence} aria-hidden="true" className="absolute inset-y-[-4px] w-px bg-white/60" style={{ left: `${Math.min(100, (l.atPence / c.registrationThresholdPence) * 100)}%` }} />)}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-fine text-ash">{a.levels.map((l) => <li key={l.atPence} className={l.reached ? "text-white" : ""}>{money(l.atPence)} {l.label}{l.reached ? " (reached)" : ""}</li>)}</ul>
      </div>
      {a.state === "over" && <p role="status" className="mt-6 max-w-2xl text-meta text-gold">One of the tests below is over the threshold. Nothing has been registered or switched on. See docs/VAT.md for what happens next and who decides.</p>}
    </section>
  );
}

function Channels({ a }: { a: Assessment }) {
  return (
    <section aria-labelledby="vat-channels">
      <h2 id="vat-channels" className="t-sub">By channel</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Taxable sales in the last 12 months. Website comes from paid live orders, Shopify from the imported order history, everything else from the ledger below. Each sale is counted once.</p>
      <div className="mt-6"><Table caption="Taxable turnover by channel, last 12 months" head={["Channel", "Sales counted", "Turnover"]}>
        {a.byChannel.map((c) => <tr key={c.channel}><Td className="text-white">{CHANNEL_LABEL[c.channel]}</Td><Td className="tabular">{c.rows}</Td><Td className="tabular text-white">{money(c.pence)}</Td></tr>)}
        <tr><Td className="font-medium text-white">Total</Td><Td className="tabular">{a.byChannel.reduce((s, c) => s + c.rows, 0)}</Td><Td className="tabular font-medium text-white">{money(a.trailing12Pence)}</Td></tr>
      </Table></div>
      {a.excludedNonTaxablePence !== 0 && <p className="mt-3 text-fine text-ash">Not counted: {money(a.excludedNonTaxablePence)} of exempt or out-of-scope sales.</p>}
    </section>
  );
}

function MonthEnds({ a, cfg }: { a: Assessment; cfg: VatConfig }) {
  return (
    <section aria-labelledby="vat-months">
      <h2 id="vat-months" className="t-sub">The 12-month test at each month end</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">HMRC looks at the 12 months ending on the last day of each month. If one is over {money(cfg.registrationThresholdPence)}, registration is normally due within 30 days of that month end.</p>
      {a.breach && <p role="status" className="mt-4 max-w-2xl text-meta text-gold">The 12 months to {dateShort(a.breach.monthEnd)} came to {money(a.breach.pence)}. If this is accurate taxable turnover, notification would normally be due by {dateShort(a.breach.notifyBy)}, with registration effective from {dateShort(a.breach.effectiveFrom)}. Confirm the dates with your accountant or HMRC.</p>}
      <div className="mt-6"><Table caption="12-month turnover at each recent month end" head={["Month end", "Previous 12 months", "Against threshold"]}>
        {a.monthEnds.map((m) => <tr key={m.monthEnd}><Td className="text-white">{dateShort(m.monthEnd)}</Td><Td className="tabular">{money(m.pence)}</Td><Td className={m.over ? "text-gold" : "text-silver"}>{m.over ? "Over" : `${Math.round((m.pence / cfg.registrationThresholdPence) * 100)}%`}</Td></tr>)}
      </Table></div>
    </section>
  );
}

function Future({ d, token, reload }: { d: Data; token: string; reload: () => void }) {
  const c = d.config; const f = d.assessment.futureTest;
  const [v, setV] = useState({ amount: pounds(c.expectedNextWindowPence), on: c.expectedUpdatedOn ?? "", note: c.expectedNote });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function save() {
    setBusy(true);
    const amount = toPence(v.amount);
    const r = await adminFetch(token, "/api/admin/vat", { method: "PUT", body: { value: { ...c, expectedNextWindowPence: amount, expectedUpdatedOn: amount === null ? null : v.on || null, expectedNote: v.note } } });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload();
  }
  return (
    <section aria-labelledby="vat-future">
      <h2 id="vat-future" className="t-sub">The next {c.futureWindowDays} days</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">A separate test: if you have reasonable grounds to expect taxable sales in the next {c.futureWindowDays} days alone to go over {money(c.registrationThresholdPence)} (a very large wholesale order, say), registration is due by the end of that period, whatever the last 12 months say. Only you can know this, so enter your honest estimate, or leave it empty.</p>
      <form className="mt-6 grid max-w-2xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Expected taxable sales, next period (£)" hint="Empty means no estimate"><input inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} className={field} /></Field>
        <Field label="Estimate made on"><input type="date" value={v.on} onChange={(e) => setV({ ...v, on: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-2"><Field label="What it is based on"><textarea rows={2} maxLength={300} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} className={`${field} h-auto py-2`} /></Field></div>
        <div className="sm:col-span-2"><Save busy={busy} msg={msg} onClick={() => void save()} /></div>
      </form>
      {f.expectedPence !== null && <p role="status" className={`mt-4 max-w-2xl text-meta ${f.over ? "text-gold" : "text-silver"}`}>{f.over ? `Your estimate is over the threshold. If it is a genuine expectation, registration would be due by ${dateShort(f.mustRegisterBy)}.` : "Your estimate is within the threshold."}{f.stale ? " This estimate is older than the forward window, so please review it." : ""}</p>}
    </section>
  );
}

function Quality({ d }: { d: Data }) {
  const { duplicates: dup } = d.assessment; const n = d.notes;
  const items: string[] = [];
  if (n.testOrdersExcluded) items.push(`${n.testOrdersExcluded} Stripe test-mode order${n.testOrdersExcluded === 1 ? " was" : "s were"} left out. Test orders are never turnover.`);
  if (dup.dropped.length) items.push(`${dup.dropped.length} duplicate row${dup.dropped.length === 1 ? " was" : "s were"} merged (same channel and reference).`);
  if (n.historicalUncertain) items.push(`${n.historicalUncertain} imported Shopify order${n.historicalUncertain === 1 ? " is" : "s are"} partly refunded or of unknown status and counted in full, so turnover is not understated.`);
  if (n.historicalNonGbp) items.push(`${n.historicalNonGbp} imported Shopify order${n.historicalNonGbp === 1 ? " is" : "s are"} not in pounds and not counted. Convert them by hand and add them to the ledger.`);
  for (const p of dup.possible) items.push(`${CHANNEL_LABEL[p.a.channel]} ${p.a.ref} and ${CHANNEL_LABEL[p.b.channel]} ${p.b.ref} have the same amount on ${dateShort(p.date)}. Check this is not one sale entered twice.`);
  if (dup.overlap.length) items.push(`${dup.overlap.length} Shopify sale${dup.overlap.length === 1 ? " is" : "s are"} dated after the website went live. Check they are not also website orders.`);
  return (
    <section aria-labelledby="vat-quality">
      <h2 id="vat-quality" className="t-sub">Data checks</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">{d.counts.orders} website orders, {d.counts.historical} imported Shopify orders and {d.counts.ledger} ledger entries in the last 27 months.</p>
      {items.length === 0 ? <p className="mt-4 text-meta text-ash">Nothing to review.</p> : <ul className="mt-4 grid max-w-3xl gap-2 text-meta text-silver">{items.map((t, i) => <li key={i} className="border-t border-line pt-2">{t}</li>)}</ul>}
    </section>
  );
}

function Ledger({ d, token, reload }: { d: Data; token: string; reload: () => void }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function add() {
    setBusy(true); setMsg("");
    const r = await adminFetch<{ added: number; skipped: number; errors: { line: number; message: string }[] }>(token, "/api/admin/vat", { method: "POST", body: { text } });
    setBusy(false);
    if (!r.ok) { setMsg(r.data.error ?? "Could not add."); return; }
    const errs = r.data.errors?.length ? ` ${r.data.errors.length} line${r.data.errors.length === 1 ? "" : "s"} skipped: ${r.data.errors.slice(0, 2).map((e) => (e.line ? `line ${e.line}, ` : "") + e.message).join(" ")}` : "";
    setMsg(`Added ${r.data.added}${r.data.skipped ? `, ${r.data.skipped} already there` : ""}.${errs}`); setText(""); reload();
  }
  async function remove(id: string) { const r = await adminFetch(token, "/api/admin/vat", { method: "DELETE", body: { id } }); if (r.ok) reload(); }
  return (
    <section aria-labelledby="vat-ledger">
      <h2 id="vat-ledger" className="t-sub">Sales from other channels</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Add TikTok Shop, wholesale, in-person and other sales here, one per line: date, channel, reference, amount, then optionally treatment and a note. Use a day label as the reference for a day&apos;s total (for example market-14-mar). A refund or credit note is a negative amount with its own reference. Website sales cannot be added here because they arrive from orders, which is what stops double counting. Channels: shopify, tiktok_shop, wholesale, in_person, other.</p>
      <form className="mt-6 grid max-w-3xl gap-4" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Field label="Sales to add" hint="Paste from a spreadsheet or type. Amounts are pounds, without VAT."><textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} spellCheck={false} className={`${field} h-auto py-2 font-mono text-sm`} /></Field>
        <div className="flex flex-wrap items-center gap-4"><button type="submit" disabled={busy || !text.trim()} className={btn("primary", "sm")}>{busy ? "Adding…" : "Add sales"}</button><p role="status" className="text-meta text-silver">{msg}</p></div>
      </form>
      <div className="mt-8">{d.ledger.length === 0 ? <Empty>No ledger entries yet.</Empty> : (
        <Table caption="Most recent ledger entries" head={["Date", "Channel", "Reference", "Amount", "Treatment", ""]}>
          {d.ledger.map((r) => <tr key={r.id}><Td>{dateShort(r.sold_on)}</Td><Td>{CHANNEL_LABEL[r.channel]}</Td><Td className="break-words text-white">{r.external_ref}{r.note && <span className="block text-fine text-ash">{r.note}</span>}</Td><Td className="tabular text-white">{money(r.amount_pence)}</Td><Td>{r.treatment}</Td><Td><button type="button" onClick={() => void remove(r.id)} aria-label={`Remove ${r.external_ref}`} className="min-h-11 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Remove</button></Td></tr>)}
        </Table>
      )}</div>
    </section>
  );
}

function Thresholds({ cfg, token, reload }: { cfg: VatConfig; token: string; reload: () => void }) {
  const [f, setF] = useState({ reg: pounds(cfg.registrationThresholdPence), dereg: pounds(cfg.deregistrationThresholdPence), win: String(cfg.futureWindowDays), live: cfg.websiteLiveFrom ?? "", checked: cfg.verifiedOn, registered: cfg.registered });
  const [levels, setLevels] = useState(cfg.warnings.map((w) => ({ amount: pounds(w.atPence), label: w.label })));
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function save() {
    setBusy(true);
    const warnings = levels.map((l) => ({ atPence: toPence(l.amount), label: l.label }));
    const r = await adminFetch(token, "/api/admin/vat", { method: "PUT", body: { value: { ...cfg, registered: f.registered, registrationThresholdPence: toPence(f.reg), deregistrationThresholdPence: toPence(f.dereg), warnings, futureWindowDays: Number(f.win), websiteLiveFrom: f.live || null, verifiedOn: f.checked } } });
    setBusy(false); setMsg(r.ok ? "Saved." : r.data.error ?? "Could not save."); if (r.ok) reload();
  }
  return (
    <section aria-labelledby="vat-thresholds">
      <h2 id="vat-thresholds" className="t-sub">Thresholds and early warnings</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">The registration threshold is {money(cfg.registrationThresholdPence)} today and the deregistration threshold {money(cfg.deregistrationThresholdPence)} (GOV.UK). Government can change them, so every figure here is editable. Check GOV.UK each Budget and update the date below.</p>
      <form className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Registration threshold (£)"><input inputMode="decimal" value={f.reg} onChange={(e) => setF({ ...f, reg: e.target.value })} className={field} /></Field>
        <Field label="Deregistration threshold (£)"><input inputMode="decimal" value={f.dereg} onChange={(e) => setF({ ...f, dereg: e.target.value })} className={field} /></Field>
        <Field label="Forward-looking window (days)"><input inputMode="numeric" value={f.win} onChange={(e) => setF({ ...f, win: e.target.value })} className={field} /></Field>
        <Field label="Thresholds last checked on"><input type="date" value={f.checked} onChange={(e) => setF({ ...f, checked: e.target.value })} className={field} /></Field>
        <Field label="Website went live on" hint="Shopify sales after this date are flagged for a double-count check"><input type="date" value={f.live} onChange={(e) => setF({ ...f, live: e.target.value })} className={field} /></Field>
        <fieldset className="sm:col-span-2"><legend className="text-meta text-silver">Early-warning levels (up to 8)</legend>
          <ul className="mt-2 grid gap-3">{levels.map((l, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-end gap-3">
              <Field label={`Level ${i + 1} amount (£)`}><input inputMode="decimal" value={l.amount} onChange={(e) => setLevels(levels.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} className={field} /></Field>
              <Field label="Label"><input maxLength={40} value={l.label} onChange={(e) => setLevels(levels.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className={field} /></Field>
              <button type="button" onClick={() => setLevels(levels.filter((_, j) => j !== i))} aria-label={`Remove level ${i + 1}`} className="min-h-11 px-2 text-meta text-silver underline-offset-4 hover:text-white hover:underline">Remove</button>
            </li>))}</ul>
          {levels.length < 8 && <button type="button" onClick={() => setLevels([...levels, { amount: "", label: "" }])} className={btn("outline", "sm", "mt-3")}>Add a level</button>}
        </fieldset>
        <label className="flex items-start gap-3 text-meta text-silver sm:col-span-2"><input type="checkbox" checked={f.registered} onChange={(e) => setF({ ...f, registered: e.target.checked })} className="mt-1" /><span>HMRC has registered Yaqeen for VAT. This only records the fact: it changes how supplier VAT is costed and registers nothing. Turning Stripe Tax on is a separate, deliberate step (docs/VAT.md).</span></label>
        <div className="sm:col-span-2"><Save busy={busy} msg={msg} onClick={() => void save()} /></div>
      </form>
    </section>
  );
}

export function VatApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <VatScreen token={token} />}</AdminScreen>;
}
