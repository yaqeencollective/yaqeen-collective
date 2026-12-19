"use client";

import { useState } from "react";
import { btn } from "../ui/button";
import { Async, Empty, dateShort, useAdminGet } from "./admin-frame";
import { Field, Table, Td, field, money } from "./ui";
import type { Post } from "./acquisition";
import { METRICS, type Insight, type ItemPerf } from "@/lib/acquisition/performance";
import type { PartnerRow, Alert } from "@/lib/acquisition/monitor";
import type { QueueEntry } from "@/lib/acquisition/social";
import type { Profitability, CostLines } from "@/lib/acquisition/profitability";

const URL = "/api/admin/acquisition/insights";
type Data = {
  ready: boolean; from: string; to: string;
  performance: { items: ItemPerf[]; totals: Record<string, number>; reporting: number; estimateOnly: number; insights: Insight[]; eligible: number };
  profitability: { result: Profitability; orders: number; costs: CostLines; notes: string[] } | null;
  partners: { rows: PartnerRow[]; totals: { owedPence: number; pendingPence: number; paidPence: number; clawbackPence: number; revenuePence: number }; alerts: Alert[] } | null;
  ramadan: { title: string; summary: string; facts: { products: { handle: string; state: string; advertise: boolean }[]; next: { due_on: string; title: string }[] }; actions: string[] } | null;
  queue: { entries: QueueEntry[]; counts: Record<string, number> }; routes: { platform: string; route: string; note: string }[];
  reports: Record<string, { title: string; at: string; summary?: string }>;
};
const LANE: Record<string, string> = { overdue: "Overdue", due_today: "Due today", this_week: "This week", later: "Later", unscheduled: "No date", awaiting_record: "Record it", done: "Posted" };
const STATE: Record<string, string> = { ready: "Ready", waitlist_only: "Waiting list only", at_risk: "At risk", unknown: "Lead time unknown" };
const COST_LABEL: Record<keyof CostLines, string> = { giftProductPence: "Gifted products", giftPackagingPence: "Gift packaging", giftDeliveryPence: "Gift delivery", commissionPence: "Commission", sponsorshipPence: "Paid placements and sponsorship", aiSpendPence: "AI spend", otherPence: "Other marketing" };

export function Insights({ token, busy, post, part }: { token: string; busy: boolean; post: Post; part: "publishing" | "profit" }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, URL);
  const act = async (body: unknown, ok: string) => { const r = await post(body, ok, URL); if (r.ok) reload(); return r; };
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && part === "publishing" && <Publishing d={data} busy={busy} act={act} />}
      {data && part === "profit" && <Profit d={data} busy={busy} act={act} />}
    </Async>
  );
}

type Act = (b: unknown, ok: string) => Promise<{ ok: boolean; data: Record<string, unknown> }>;

function RunButton({ k, label, busy, act }: { k: string; label: string; busy: boolean; act: Act }) {
  return <button type="button" disabled={busy} className={btn("outline", "sm")} onClick={() => act({ op: "agent.run", key: k }, "Report written.")}>{label}</button>;
}

function Publishing({ d, busy, act }: { d: Data; busy: boolean; act: Act }) {
  const posted = d.performance.items;
  const [f, setF] = useState<{ itemId: string; platform: string; source: string; collectedOn: string; m: Record<string, string> }>({ itemId: "", platform: "instagram", source: "platform", collectedOn: new Date().toISOString().slice(0, 10), m: {} });
  const submit = () => act({ op: "metrics.add", itemId: f.itemId, platform: f.platform, source: f.source, collectedOn: f.collectedOn, metrics: f.m }, "Results saved.").then((r) => { if (r.ok) setF({ ...f, m: {} }); });
  return (
    <section aria-labelledby="ac-pub" className="grid gap-10">
      <div>
        <h2 id="ac-pub" className="t-sub">Publishing queue</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Approved posts only. Until a platform connection is approved, you export each post, publish it yourself and record the day here. A post counts as published only when you record it or the platform confirms it.</p>
        <ul className="mt-3 grid gap-1 text-meta text-silver">{d.routes.map((r) => <li key={r.platform}><span className="capitalize text-white">{r.platform}</span>: {r.route === "manual_export" ? "manual export" : "connection ready"}. {r.note}</li>)}</ul>
        <div className="mt-4 flex flex-wrap items-center gap-3"><RunButton k="social" label="Write queue report" busy={busy} act={act} />
          <span className="text-fine text-ash">{Object.entries(d.queue.counts).filter(([, n]) => n > 0).map(([k, n]) => `${LANE[k]} ${n}`).join(" · ") || "Nothing approved yet."}</span></div>
        {d.queue.entries.length === 0 ? <div className="mt-4"><Empty>Nothing approved yet. Approve a post in the Content tab and it appears here.</Empty></div> : (
          <div className="mt-4"><Table head={["When", "Post", "Where", "Status", "Next step"]} caption="Approved posts by date">
            {d.queue.entries.map((e) => <tr key={e.id} className="border-t border-line"><Td>{e.publish_on ? dateShort(e.publish_on) : "–"}</Td><Td>{e.title}</Td><Td>{e.platform}</Td><Td>{LANE[e.lane]}</Td><Td>{e.action}</Td></tr>)}
          </Table></div>)}
      </div>

      <div>
        <h2 className="t-sub">Results</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Enter numbers you read from Instagram or TikTok, or from our own analytics. A number nobody entered shows as unavailable, never zero, and estimates are kept out of every total.</p>
        {posted.length === 0 ? <div className="mt-4"><Empty>No post has been recorded as published yet, so there is nothing to measure.</Empty></div> : (
          <>
            <ul className="mt-4 grid max-w-2xl gap-2 text-meta text-silver">{d.performance.insights.map((i, n) => <li key={n}><span className="text-white">{i.kind === "winner" ? "Worked: " : i.kind === "leak" ? "Leaking: " : i.kind === "gap" ? "Missing: " : ""}</span>{i.text}</li>)}</ul>
            <div className="mt-4"><Table head={["Post", "Views", "Reach", "Saves", "Link clicks", "Orders", "Revenue", "Reported"]} caption="Post results">
              {posted.map((p) => <tr key={p.item.id} className="border-t border-line"><Td>{p.item.title}</Td>
                {(["views", "reach", "saves", "link_clicks", "orders"] as const).map((k) => <Td key={k}>{p.values[k] ?? <span className="text-ash" title="Not entered">n/a</span>}</Td>)}
                <Td>{p.values.attributed_revenue_pence == null ? <span className="text-ash">n/a</span> : money(p.values.attributed_revenue_pence)}</Td><Td>{p.collected_on ? dateShort(p.collected_on) : p.estimateOnly ? "estimate only" : "–"}</Td></tr>)}
            </Table></div>
            <form className="mt-6 grid max-w-3xl gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <h3 className="text-meta font-medium text-white">Add results</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Post"><select className={field} value={f.itemId} onChange={(e) => setF({ ...f, itemId: e.target.value })} required><option value="">Choose…</option>{posted.map((p) => <option key={p.item.id} value={p.item.id}>{p.item.title}</option>)}</select></Field>
                <Field label="Where the numbers came from"><select className={field} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="platform">The platform&apos;s own screen or export</option><option value="site">Our site analytics</option><option value="estimate">An estimate (not counted)</option></select></Field>
                <Field label="Platform"><select className={field} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}><option value="instagram">Instagram</option><option value="tiktok">TikTok</option><option value="site">Site</option></select></Field>
                <Field label="Day you read them"><input type="date" className={field} value={f.collectedOn} onChange={(e) => setF({ ...f, collectedOn: e.target.value })} required /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">{METRICS.map((m) => <Field key={m.key} label={m.label}><input inputMode="numeric" className={field} value={f.m[m.key] ?? ""} onChange={(e) => setF({ ...f, m: { ...f.m, [m.key]: e.target.value } })} /></Field>)}</div>
              <div><button type="submit" disabled={busy || !f.itemId} className={btn("primary", "sm")}>Save results</button></div>
            </form>
          </>)}
      </div>
    </section>
  );
}

function Profit({ d, busy, act }: { d: Data; busy: boolean; act: Act }) {
  const p = d.profitability; const m = d.partners; const r = d.ramadan;
  return (
    <section aria-labelledby="ac-profit" className="grid gap-10">
      <div>
        <h2 id="ac-profit" className="t-sub">Marketing profit</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">{dateShort(d.from)} to {dateShort(d.to)}. Spend against what orders from creator links earned, using the same costs as Finance. A cost nobody has entered is shown as missing and stops the profit figure, because treating it as zero would flatter the result.</p>
        {!p ? <div className="mt-4"><Empty>Could not read the finance data.</Empty></div> : (
          <div className="mt-4 grid gap-6">
            <dl className="grid max-w-3xl grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4 text-meta">
              {([["Spend", p.result.spendPence], ["Earned (goods)", p.result.earnedGoodsPence], ["Contribution", p.result.contributionPence]] as const).map(([k, v]) => <div key={k}><dt className="text-ash">{k}</dt><dd className="text-row text-white">{v == null ? "Incomplete" : money(v)}</dd></div>)}
              <div><dt className="text-ash">Return on spend</dt><dd className="text-row text-white">{p.result.romiPct == null ? "n/a" : `${p.result.romiPct}%`}</dd></div>
            </dl>
            <p className="max-w-2xl text-meta text-white">{p.result.paybackNote}</p>
            <Table head={["Spend line", "Amount"]} caption="Spend lines">
              {(Object.keys(COST_LABEL) as (keyof CostLines)[]).map((k) => <tr key={k} className="border-t border-line"><Td>{COST_LABEL[k]}</Td><Td>{p.costs[k] == null ? <span className="text-white">Not entered</span> : money(p.costs[k])}</Td></tr>)}
            </Table>
            <p className="text-fine text-ash">{p.orders} attributed order{p.orders === 1 ? "" : "s"} in this period. {p.notes.join(" ")}</p>
          </div>)}
      </div>

      <div>
        <h2 className="t-sub">Partner monitor</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">Calculated from orders, commission entries and costs. It reports what needs your attention; it never approves, pays or changes terms.</p>
        <div className="mt-3"><RunButton k="affiliate" label="Write partner report" busy={busy} act={act} /></div>
        {!m || m.rows.length === 0 ? <div className="mt-4"><Empty>No partners with approved terms or attributed orders yet.</Empty></div> : (
          <div className="mt-4 grid gap-4">
            <p className="text-meta text-silver">Owed {money(m.totals.owedPence)} · waiting for approval {money(m.totals.pendingPence)} · paid {money(m.totals.paidPence)}{m.totals.clawbackPence ? ` · to recover ${money(m.totals.clawbackPence)}` : ""}</p>
            <Table head={["Partner", "Orders", "Goods", "Owed", "Contribution", "After gifts"]} caption="Partners">
              {m.rows.map((x) => <tr key={x.creator.id} className="border-t border-line"><Td>{x.creator.name}</Td><Td>{x.orders}</Td><Td>{money(x.revenuePence)}</Td><Td>{money(x.owedPence)}</Td><Td>{x.contributionPence == null ? <span title={x.contributionMissing.join(", ")}>Unknown</span> : money(x.contributionPence)}</Td><Td>{money(x.netAfterGiftsPence)}</Td></tr>)}
            </Table>
            {m.alerts.length > 0 && <ul className="grid gap-1 text-meta text-silver">{m.alerts.map((a, i) => <li key={i}><span className="text-white">{a.level === "act" ? "Act: " : a.level === "watch" ? "Watch: " : ""}</span>{a.text}</li>)}</ul>}
          </div>)}
      </div>

      <div>
        <h2 className="t-sub">Ramadan readiness</h2>
        <p className="mt-2 max-w-2xl text-meta text-silver">{r?.summary ?? "Set the expected Ramadan start in Ramadan and settings."} Nothing is shown as available unless it is purchasable with counted stock.</p>
        <div className="mt-3"><RunButton k="ramadan" label="Write readiness report" busy={busy} act={act} /></div>
        {r && r.facts.products.length > 0 && <div className="mt-4"><Table head={["Product", "State", "May be advertised as available"]} caption="Ramadan readiness">
          {r.facts.products.map((x) => <tr key={x.handle} className="border-t border-line"><Td>{x.handle}</Td><Td>{STATE[x.state] ?? x.state}</Td><Td>{x.advertise ? "Yes" : "No"}</Td></tr>)}</Table></div>}
        {r && r.actions.length > 0 && <ul className="mt-4 grid max-w-2xl gap-1 text-meta text-silver">{r.actions.map((a, i) => <li key={i}>{a}</li>)}</ul>}
      </div>
    </section>
  );
}
