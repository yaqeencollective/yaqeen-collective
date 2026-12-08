export type AgentValueRow = { key: string; name: string; engine: string; spendPence: number; runs: number; failedRuns: number; proposed: number; approved: number; rejected: number; costPerApprovedPence: number | null; verdict: string; reason: string };
export type ServiceRow = { key: string; name: string; need: string; state: string; monthlyUsd: number; plan: string; upgradeTrigger: string };
export type ValueData = { agents: AgentValueRow[]; services: ServiceRow[]; floorNow: { usd: number; gbpPence: number }; floorLaunch: { usd: number; gbpPence: number }; notMeasured: string[]; readOn: string; note: string };

const VERDICT: Record<string, string> = { no_data: "No data yet", keep: "Keep", watch: "Watch", pause_candidate: "Consider pausing" };
const money = (pence: number) => `£${(pence / 100).toFixed(2)}`;
const words = (s: string) => s.split("_").join(" ");

/** Value for money: measured facts only. Unknowns are listed as unknown, never estimated. */
export function Value({ v }: { v: ValueData }) {
  const rows = v.agents.filter((a) => a.runs > 0 || a.spendPence > 0 || a.proposed > 0);
  return (
    <section aria-labelledby="ag-value" className="grid gap-5">
      <h2 id="ag-value" className="t-sub">Value for money</h2>
      <p className="max-w-prose text-meta text-silver">
        Measured facts only. Fixed monthly cost of services running today {money(v.floorNow.gbpPence)}; at launch {money(v.floorLaunch.gbpPence)} (list prices read {v.readOn}, USD converted at a conservative rate; UK VAT on invoices is unconfirmed).
      </p>
      {rows.length === 0 ? (
        <p className="text-meta text-ash">No agent has run yet, so there is nothing to judge. Spend, outputs approved and cost per approved output appear here after the first runs.</p>
      ) : (
        <ul className="grid gap-px bg-line">
          {rows.map((a) => (
            <li key={a.key} className="grid gap-1 bg-ink py-3 sm:grid-cols-[1.2fr_repeat(4,1fr)] sm:items-center">
              <span className="text-row">{a.name}</span>
              <span className="text-meta text-silver">Spent {money(a.spendPence)}</span>
              <span className="text-meta text-silver">{a.runs} runs, {a.failedRuns} failed</span>
              <span className="text-meta text-silver">{a.approved} approved of {a.proposed}</span>
              <span className="text-meta text-silver">{a.costPerApprovedPence === null ? "No cost per approved output yet" : `${money(a.costPerApprovedPence)} per approved output`}</span>
              <span className={`text-meta sm:col-span-5 ${a.verdict === "pause_candidate" ? "text-gold" : "text-ash"}`}>{VERDICT[a.verdict]}: {a.reason}</span>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary className="press cursor-pointer text-meta text-silver">Services and what each costs</summary>
        <ul className="mt-3 grid gap-px bg-line">
          {v.services.map((s) => (
            <li key={s.key} className="grid gap-1 bg-ink py-3">
              <span className="text-row">{s.name} <span className="text-meta text-ash">({words(s.need)}, {words(s.state)})</span></span>
              <span className="text-meta text-silver">{s.plan}{s.monthlyUsd > 0 ? `, about $${s.monthlyUsd} a month` : ", no monthly fee"}</span>
              <span className="text-meta text-ash">Upgrade when: {s.upgradeTrigger}</span>
            </li>
          ))}
        </ul>
      </details>
      <div>
        <p className="text-meta text-silver">Not measured yet (shown as unknown, never estimated):</p>
        <ul className="mt-1 list-disc pl-5 text-meta text-ash">{v.notMeasured.map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
    </section>
  );
}
