import { USD_TO_GBP } from "./pricing";

/**
 * Value for money. Pure. Shows what each agent and service costs and what it produced, using only measured facts.
 * It never invents a benefit: attributed revenue and founder time saved are reported as "not measured" until a real
 * measurement exists, and a verdict is only a prompt for the founder (pause, watch, keep), never an action.
 */
export type ServiceCost = { key: string; name: string; need: string; state: string; monthlyUsd: number; plan: string; free: string; usageBased: string; upgradeTrigger: string; alternatives: string; value: string };

export type ValueInput = {
  agents: { key: string; name: string; engine: "rules" | "model" }[];
  usage: { agent_key: string; cost_pence: number }[];
  runs: { agent_key: string; status: string }[];
  approvals: { agent_key: string; status: string }[];
};

export type Verdict = "no_data" | "keep" | "watch" | "pause_candidate";
export type AgentValue = {
  key: string; name: string; engine: "rules" | "model";
  spendPence: number; runs: number; failedRuns: number; proposed: number; approved: number; rejected: number;
  /** null when nothing has been approved: never divide by zero, never guess. */
  costPerApprovedPence: number | null; costPerRunPence: number | null;
  verdict: Verdict; reason: string;
};

export const NOT_MEASURED = [
  "Attributed revenue per agent (no published agent content has been tracked to orders yet)",
  "Attributed contribution profit per agent (needs product costs and tracked orders)",
  "Founder time saved (no honest way to measure it automatically; any figure would be an assumption)",
];

export function agentValues(i: ValueInput): AgentValue[] {
  return i.agents.map((a) => {
    const spendPence = i.usage.filter((u) => u.agent_key === a.key).reduce((s, u) => s + Number(u.cost_pence || 0), 0);
    const runs = i.runs.filter((r) => r.agent_key === a.key);
    const ok = runs.filter((r) => r.status === "succeeded").length;
    const failedRuns = runs.filter((r) => r.status === "failed").length;
    const mine = i.approvals.filter((p) => p.agent_key === a.key);
    const approved = mine.filter((p) => p.status === "approved" || p.status === "executed").length;
    const rejected = mine.filter((p) => p.status === "rejected").length;
    const decided = approved + rejected;
    let verdict: Verdict = "keep"; let reason = "Within its limits.";
    if (runs.length === 0 && spendPence === 0) { verdict = "no_data"; reason = "No runs yet, so there is nothing to judge."; }
    else if (spendPence > 0 && runs.length >= 3 && approved === 0) { verdict = "pause_candidate"; reason = "It has spent money across several runs without one approved output."; }
    else if (runs.length >= 3 && failedRuns / runs.length > 0.5) { verdict = "watch"; reason = "More than half its runs failed."; }
    else if (spendPence > 0 && decided >= 5 && approved / decided < 0.25) { verdict = "watch"; reason = "Fewer than a quarter of its outputs were approved."; }
    else if (spendPence === 0 && a.engine === "rules") reason = "Costs nothing to run.";
    return {
      key: a.key, name: a.name, engine: a.engine, spendPence, runs: runs.length, failedRuns, proposed: mine.length, approved, rejected,
      costPerApprovedPence: approved > 0 ? Math.round(spendPence / approved) : null, costPerRunPence: ok > 0 ? Math.round(spendPence / ok) : null, verdict, reason,
    };
  });
}

/** Monthly floor of services that are essential or already running, in GBP pence, at the conservative exchange rate. */
export function serviceFloor(services: ServiceCost[], when: "now" | "launch"): { usd: number; gbpPence: number } {
  const count = services.filter((s) => (when === "launch" ? s.need !== "optional" : s.state !== "hobby_free_now" && s.state !== "design_ready"));
  const usd = count.reduce((n, s) => n + s.monthlyUsd, 0);
  return { usd, gbpPence: Math.round(usd * USD_TO_GBP * 100) };
}
