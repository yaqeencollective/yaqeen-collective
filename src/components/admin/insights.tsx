"use client";

import { useState } from "react";
import Link from "next/link";
import { btn } from "../ui/button";
import { AdminScreen, Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, Table, Td, field, money } from "./ui";
import type { Summary } from "@/lib/insights";

type Agent = {
  key: string; name: string; purpose: string; status: string; monthly_cap_pence: number; engine?: "rules" | "model";
  schedule?: { when: string; enabled: boolean; label: string } | null;
  lastRun?: { at: string; status: string; trigger: string; summary: string | null; error: string | null } | null;
};
type Approval = { id: string; agent_key: string; kind: string; title: string; status: string; created_at: string; payload?: { summary?: string; actions?: string[]; facts?: string[] } };
type Data = {
  summary: Summary;
  counts: { orders: number; historical: number; ledger: number };
  margin: { products: number; withCost: number; missing: string[]; pct: number };
  reviews: { pending: number; approved: number };
  ai: { ready: boolean; cron?: { configured: boolean; emailConfigured: boolean }; agents: Agent[]; approvals: Approval[]; spend: { spentPence: number; capPence: number; remainingPence: number; byAgent: Record<string, number>; blocked: boolean } };
};

const CHANNEL: Record<string, string> = { website: "Website", shopify: "Shopify history", tiktok_shop: "TikTok Shop", wholesale: "Wholesale", in_person: "In person", other: "Other" };
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

export function InsightsApp({ configured }: { configured: boolean }) {
  return <AdminScreen configured={configured}>{(token) => <InsightsScreen token={token} />}</AdminScreen>;
}

function InsightsScreen({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/insights");
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
          <Headline d={data} />
          <Months s={data.summary} />
          <Channels d={data} />
          <Readiness d={data} />
          <AiOps d={data} token={token} reload={reload} />
        </div>
      )}
    </Async>
  );
}

function Headline({ d }: { d: Data }) {
  const s = d.summary;
  const none = s.allTimePence === 0;
  return (
    <section aria-labelledby="ins-head">
      <h2 id="ins-head" className="t-sub">Revenue</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Money taken, net of refunds, in pounds. Website orders come from the store, Shopify history from the archive, other channels from the sales ledger in VAT. Test orders are never counted.</p>
      {none && <p role="status" className="mt-6 max-w-2xl text-row text-white">No sales are recorded yet, so every figure is zero. Load the Shopify history or take the first order and this fills in.</p>}
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Last 30 days" value={money(s.last30Pence)} sub={s.change30Pct === null ? "No earlier 30 days to compare" : `${s.change30Pct > 0 ? "+" : ""}${s.change30Pct}% on the 30 days before`} />
        <Stat label="Last 12 months" value={money(s.trailing12Pence)} sub={`${money(s.last90Pence)} in the last 90 days`} />
        <Stat label="Orders, last 30 days" value={String(s.orders30)} sub={s.avgOrderPence === null ? "No average yet" : `Average order ${money(s.avgOrderPence)}`} />
        <Stat label="Shopify baseline" value={money(s.shopifyBaselinePence)} sub={`${s.shopifyOrders} orders in the archive${s.firstSale ? `, first sale ${dateShort(s.firstSale)}` : ""}`} />
      </div>
    </section>
  );
}

function Months({ s }: { s: Summary }) {
  const max = Math.max(1, ...s.months.map((m) => Math.max(0, m.totalPence)));
  return (
    <section aria-labelledby="ins-months">
      <h2 id="ins-months" className="t-sub">By month</h2>
      <div className="mt-6">
        <Table head={["Month", "Revenue", "", "Orders"]} caption="Revenue by month, last 12 months">
          {s.months.map((m) => (
            <tr key={m.month}>
              <Td>{monthLabel(m.month)}</Td>
              <Td className="tabular whitespace-nowrap">{money(m.totalPence)}</Td>
              <Td className="w-full min-w-24"><div aria-hidden="true" className="h-2 bg-white/10"><div className="h-2 bg-white" style={{ width: `${(Math.max(0, m.totalPence) / max) * 100}%` }} /></div></Td>
              <Td className="tabular">{m.orders}</Td>
            </tr>
          ))}
        </Table>
      </div>
    </section>
  );
}

function Channels({ d }: { d: Data }) {
  const c = d.summary.channels;
  return (
    <section aria-labelledby="ins-chan">
      <h2 id="ins-chan" className="t-sub">By channel</h2>
      <p className="mt-2 text-meta text-silver">Last 12 months. {d.counts.orders} website, {d.counts.historical} Shopify history and {d.counts.ledger} ledger rows are read.</p>
      <div className="mt-6">
        {c.length === 0 ? <Empty>No sales in the last 12 months.</Empty> : (
          <Table head={["Channel", "Revenue", "Share", "Orders"]} caption="Revenue by channel">
            {c.map((r) => <tr key={r.channel}><Td>{CHANNEL[r.channel] ?? r.channel}</Td><Td className="tabular">{money(r.totalPence)}</Td><Td className="tabular">{r.sharePct}%</Td><Td className="tabular">{r.orders}</Td></tr>)}
          </Table>
        )}
      </div>
    </section>
  );
}

function Readiness({ d }: { d: Data }) {
  const m = d.margin;
  return (
    <section aria-labelledby="ins-ready">
      <h2 id="ins-ready" className="t-sub">Profit and reviews</h2>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Margin ready" value={`${m.pct}%`} sub={m.withCost === 0 ? "No supplier costs entered yet, so profit cannot be shown" : `${m.withCost} of ${m.products} products have a cost`} tone={m.withCost === 0 ? "warn" : undefined} />
        <Stat label="Reviews waiting" value={String(d.reviews.pending)} sub={`${d.reviews.approved} approved and shown. Nothing shows until you approve it`} />
        <Stat label="Attribution" value="Not live" sub="Visits by source and creator start once tracking is switched on with consent" />
      </div>
      <p className="mt-6 max-w-2xl text-meta text-silver">Add each product&apos;s supplier cost in <Link href="/admin/launch" className="text-white underline underline-offset-4">Ramadan launch</Link> to unlock margin. Until then no profit figure is shown, because a guess would mislead.</p>
    </section>
  );
}

function AiOps({ d, token, reload }: { d: Data; token: string; reload: () => void }) {
  const a = d.ai;
  const [cap, setCap] = useState((a.spend.capPence / 100).toFixed(2));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const post = async (body: unknown, ok: string) => {
    setBusy(true); setMsg("");
    const r = await adminFetch(token, "/api/admin/insights", { method: "POST", body });
    setBusy(false); setMsg(r.ok ? ok : r.data.error ?? "Could not save.");
    if (r.ok) reload();
  };
  if (!a.ready) return <section aria-labelledby="ins-ai"><h2 id="ins-ai" className="t-sub">Automation</h2><p className="mt-4 max-w-2xl text-meta text-silver">The automation tables are not set up in this database yet.</p></section>;
  const proposed = a.approvals.filter((x) => x.status === "proposed");
  return (
    <section aria-labelledby="ins-ai">
      <h2 id="ins-ai" className="t-sub">Automation</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">Only the weekly report agent can run today. It works from your own figures with fixed rules, so it costs nothing and uses no AI model. The other agents need an AI model provider and a spending limit, which are not connected, so they cannot run. Agents only propose; you approve or reject. Spending is capped by the database itself, and a limit of £0 blocks all of it.</p>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="AI spend this month" value={money(a.spend.spentPence)} sub={a.spend.blocked ? "Limit £0: spending is blocked" : `${money(a.spend.remainingPence)} left of ${money(a.spend.capPence)}`} />
        <div className="grid content-start gap-3 border-t border-line pt-4">
          <Field label="Overall monthly limit (£)" hint="Up to £1,000. Leave at 0 to keep AI off."><input inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} className={field} /></Field>
          <div className="flex items-center gap-4"><button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => { const n = Math.round(Number(cap) * 100); if (!Number.isFinite(n)) { setMsg("Enter an amount."); return; } void post({ op: "budget", capPence: n }, "Limit saved."); }}>Save limit</button><p role="status" className="text-meta text-silver">{msg}</p></div>
        </div>
      </div>

      <h3 className="mt-12 text-row font-medium text-white">Agents</h3>
      {a.cron && !a.cron.configured && <p className="mt-2 max-w-2xl text-meta text-silver">Scheduling is not switched on yet: the daily wake-up needs a secret (CRON_SECRET) added in Vercel. Until then you can still press Run now.</p>}
      {a.cron && a.cron.configured && !a.cron.emailConfigured && <p className="mt-2 max-w-2xl text-meta text-silver">Email is not configured, so scheduled reports are saved here but not emailed.</p>}
      <div className="mt-4">
        <Table head={["Agent", "What it does", "Runs on", "Status", "Schedule", "Last run", "Spent"]} caption="Agents">
          {a.agents.map((g) => {
            const rules = g.engine === "rules";
            return (
              <tr key={g.key}>
                <Td className="whitespace-nowrap text-white">{g.name}</Td>
                <Td className="min-w-48 max-w-sm text-silver">{g.purpose}</Td>
                <Td className="whitespace-nowrap">{rules ? "Rules, no cost" : "Needs an AI model"}</Td>
                <Td className="whitespace-nowrap">
                  {rules ? <button type="button" disabled={busy} className={btn("outline", "sm")} aria-label={`${g.status === "active" ? "On" : "Off"}, press to switch ${g.status === "active" ? "off" : "on"}: ${g.name}`} onClick={() => post({ op: "agent", key: g.key, status: g.status === "active" ? "paused" : "active" }, g.status === "active" ? "Switched off." : "Switched on.")}>{g.status === "active" ? "On" : "Off"}</button> : "Not available"}
                </Td>
                <Td className="min-w-40">
                  {rules ? <><span className="block text-silver">{g.schedule?.enabled ? g.schedule.label : "Off"}</span>
                    <button type="button" disabled={busy || g.status !== "active"} className="min-h-11 text-meta text-silver underline-offset-4 hover:text-white hover:underline disabled:opacity-50" onClick={() => post({ op: "schedule", key: g.key, enabled: !(g.schedule?.enabled) }, g.schedule?.enabled ? "Schedule off." : "Scheduled.")}>{g.schedule?.enabled ? "Turn schedule off" : "Run every Monday"}</button></> : "–"}
                </Td>
                <Td className="min-w-48 max-w-xs">
                  {g.lastRun ? <><span className="block text-silver">{dateShort(g.lastRun.at)} · {g.lastRun.status}</span><span className="block text-fine text-ash">{g.lastRun.error ?? g.lastRun.summary}</span></> : <span className="text-ash">Never</span>}
                  {rules && <button type="button" disabled={busy || g.status !== "active"} className="min-h-11 text-meta text-white underline-offset-4 hover:underline disabled:opacity-50" aria-label={`Run now: ${g.name}`} onClick={() => post({ op: "run", key: g.key }, "Report created. It is below.")}>Run now</button>}
                </Td>
                <Td className="tabular">{money(a.spend.byAgent[g.key] ?? 0)}</Td>
              </tr>
            );
          })}
        </Table>
      </div>

      <h3 className="mt-12 text-row font-medium text-white">Waiting for your approval</h3>
      <div className="mt-4">
        {proposed.length === 0 ? <Empty>Nothing is waiting. Reports and proposals from agents will appear here.</Empty> : (
          <ul className="divide-y divide-line border-y border-line">
            {proposed.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="max-w-2xl"><p className="text-row text-white">{p.title}</p><p className="text-fine text-ash">{p.kind.replace(/_/g, " ")} from {p.agent_key}, {dateShort(p.created_at)}</p>
                  {p.kind === "report" && p.payload && <div className="mt-3 text-meta text-silver"><p className="text-white">{p.payload.summary}</p>{(p.payload.actions?.length ?? 0) > 0 && <ul className="mt-2 list-disc pl-5">{p.payload.actions!.map((x, n) => <li key={n}>{x}</li>)}</ul>}{(p.payload.facts?.length ?? 0) > 0 && <ul className="mt-2 list-disc pl-5 text-ash">{p.payload.facts!.map((x, n) => <li key={n}>{x}</li>)}</ul>}</div>}
                </div>
                <div className="flex gap-3">
                  <button type="button" disabled={busy} className={btn("primary", "sm")} onClick={() => post({ op: "decide", id: p.id, decision: "approved" }, p.kind === "report" ? "Marked as read." : "Approved.")} aria-label={`${p.kind === "report" ? "Mark read" : "Approve"} ${p.title}`}>{p.kind === "report" ? "Mark read" : "Approve"}</button>
                  {p.kind !== "report" && <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => post({ op: "decide", id: p.id, decision: "rejected" }, "Rejected.")} aria-label={`Reject ${p.title}`}>Reject</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
