import { describe, expect, it } from "vitest";
import { agentValues, serviceFloor, NOT_MEASURED, type ServiceCost } from "../src/lib/ai/value";
import services from "../data/services.json";

const A = [{ key: "content", name: "Content", engine: "model" as const }, { key: "insights", name: "Insights", engine: "rules" as const }];
const runs = (n: number, status: string, key = "content") => Array.from({ length: n }, () => ({ agent_key: key, status }));
const appr = (n: number, status: string, key = "content") => Array.from({ length: n }, () => ({ agent_key: key, status }));

describe("value for money", () => {
  it("says no data rather than guessing when an agent has never run", () => {
    const v = agentValues({ agents: A, usage: [], runs: [], approvals: [] });
    expect(v.every((x) => x.verdict === "no_data" && x.costPerApprovedPence === null)).toBe(true);
  });
  it("computes cost per approved output only from approvals, and never divides by zero", () => {
    const v = agentValues({ agents: A, usage: [{ agent_key: "content", cost_pence: 6 }], runs: runs(1, "succeeded"), approvals: [...appr(3, "approved"), ...appr(2, "rejected")] });
    expect(v[0]).toMatchObject({ spendPence: 6, approved: 3, rejected: 2, costPerApprovedPence: 2, verdict: "keep" });
    expect(agentValues({ agents: A, usage: [{ agent_key: "content", cost_pence: 6 }], runs: runs(1, "succeeded"), approvals: [] })[0].costPerApprovedPence).toBeNull();
  });
  it("flags money spent with nothing approved, and mostly failing or mostly rejected agents", () => {
    expect(agentValues({ agents: A, usage: [{ agent_key: "content", cost_pence: 9 }], runs: runs(3, "succeeded"), approvals: appr(4, "rejected") })[0].verdict).toBe("pause_candidate");
    expect(agentValues({ agents: A, usage: [], runs: [...runs(3, "failed"), ...runs(1, "succeeded")], approvals: [] })[0].verdict).toBe("watch");
    expect(agentValues({ agents: A, usage: [{ agent_key: "content", cost_pence: 9 }], runs: runs(2, "succeeded"), approvals: [...appr(1, "approved"), ...appr(5, "rejected")] })[0].verdict).toBe("watch");
  });
  it("a free rules agent is never a pause candidate", () => {
    expect(agentValues({ agents: A, usage: [], runs: runs(5, "succeeded", "insights"), approvals: [] }).find((x) => x.key === "insights")).toMatchObject({ spendPence: 0, verdict: "keep" });
  });
  it("lists what is not measured instead of inventing it", () => {
    expect(NOT_MEASURED.join(" ")).toMatch(/time saved/i);
  });
  it("the service register: essential floor is Vercel Pro at launch and nothing else recurring", () => {
    const s = services.services as ServiceCost[];
    expect(serviceFloor(s, "now").usd).toBe(0);
    expect(serviceFloor(s, "launch").usd).toBe(20);
    expect(s.filter((x) => x.monthlyUsd > 0).map((x) => x.key)).toEqual(["vercel"]);
    expect(s.find((x) => x.key === "media_generation")?.state).toBe("disabled");
  });
});
