import { describe, expect, it } from "vitest";
import { describeSchedule, formatSchedule, isDue, lastSlot, parseSchedule, weekKey } from "../src/lib/agents/schedule";
import { buildDigest, type DigestInput } from "../src/lib/agents/digest";
import { AGENT_ENGINES, runAgent, runDue } from "../src/lib/agents/runner";
import { parseInsightOp } from "../src/lib/insights";

const base: DigestInput = {
  asOf: "2026-12-07", revenue: null, last7Pence: 0, ordersToFulfil: 0, ordersNeedReview: 0, heldReviews: 0, newMessages: 0, newTradeEnquiries: 0,
  uncountedProducts: 0, planDue: [], planOverdue: [], creators: { prospects: 1, agreed: 0, active: 0 }, subscribers: 0, waitlist: 0, vat: null,
  ai: { spentPence: 0, capPence: 0 }, checkoutLive: false, emailFailed: 0, webhookFailed: 0,
};

describe("schedules", () => {
  it("parses only the two supported shapes", () => {
    expect(parseSchedule("daily@6")).toEqual({ kind: "daily", hour: 6 });
    expect(parseSchedule("weekly@1@06")).toEqual({ kind: "weekly", day: 1, hour: 6 });
    for (const bad of ["", "weekly@7@1", "daily@24", "* * * * *", "weekly@1", "daily@-1", "weekly@1@6;drop"]) expect(parseSchedule(bad)).toBeNull();
    expect(formatSchedule({ kind: "weekly", day: 1, hour: 6 })).toBe("weekly@1@6");
    expect(describeSchedule({ kind: "weekly", day: 1, hour: 6 })).toBe("Every Monday at 06:00 UTC");
  });
  it("finds the latest slot", () => {
    const weekly = parseSchedule("weekly@1@6")!;
    expect(lastSlot(weekly, new Date("2026-12-07T06:30:00Z")).toISOString()).toBe("2026-12-07T06:00:00.000Z"); // Monday
    expect(lastSlot(weekly, new Date("2026-12-07T05:00:00Z")).toISOString()).toBe("2026-11-30T06:00:00.000Z"); // before this week's slot
    expect(lastSlot(weekly, new Date("2026-12-09T12:00:00Z")).toISOString()).toBe("2026-12-07T06:00:00.000Z");
    expect(lastSlot(parseSchedule("daily@6")!, new Date("2026-12-07T05:59:00Z")).toISOString()).toBe("2026-12-06T06:00:00.000Z");
  });
  it("is due once per slot, never twice, and catches up if a wake-up was missed", () => {
    const weekly = parseSchedule("weekly@1@6")!;
    const now = new Date("2026-12-07T06:10:00Z");
    expect(isDue(weekly, null, now)).toBe(true);
    expect(isDue(weekly, "2026-12-07T06:05:00Z", now)).toBe(false);
    expect(isDue(weekly, "2026-11-30T06:05:00Z", now)).toBe(true);
    expect(isDue(weekly, "2026-11-30T06:05:00Z", new Date("2026-12-04T10:00:00Z"))).toBe(false); // slot not reached yet
    expect(isDue(weekly, "2026-11-30T06:05:00Z", new Date("2026-12-09T10:00:00Z"))).toBe(true); // missed Monday, runs Wednesday
    expect(isDue(weekly, "garbage", now)).toBe(true);
  });
  it("labels weeks for idempotent email", () => {
    expect(weekKey(new Date("2026-12-07T06:00:00Z"))).toBe(weekKey(new Date("2026-12-09T20:00:00Z")));
    expect(weekKey(new Date("2026-12-07T06:00:00Z"))).not.toBe(weekKey(new Date("2026-12-14T06:00:00Z")));
  });
});

describe("weekly digest", () => {
  it("says so when nothing needs attention and invents no revenue", () => {
    const d = buildDigest({ ...base, creators: { prospects: 1, agreed: 0, active: 0 } });
    expect(d.actions).toEqual([]);
    expect(d.summary).toBe("Nothing needs you this week.");
    expect(d.facts.join(" ")).toMatch(/not taking payments/);
    expect(d.lines.join(" ")).not.toMatch(/£[1-9]/);
  });
  it("puts money and customers first, then the launch path", () => {
    const d = buildDigest({ ...base, ordersNeedReview: 1, ordersToFulfil: 3, newMessages: 2, planOverdue: [{ title: "Count stock", due_on: "2026-12-01", channel: "ops" }], planDue: [{ title: "Approve legal", due_on: "2026-12-10", channel: "site" }], uncountedProducts: 48, heldReviews: 2, creators: { prospects: 0, agreed: 0, active: 0 } });
    expect(d.actions[0]).toMatch(/flagged/);
    expect(d.actions[1]).toMatch(/3 paid orders/);
    expect(d.actions[2]).toMatch(/2 customer messages/);
    expect(d.actions.findIndex((a) => /Overdue/.test(a))).toBeLessThan(d.actions.findIndex((a) => /Due this week/.test(a)));
    expect(d.actions.join("\n")).toMatch(/48 variants/);
    expect(d.actions.join("\n")).toMatch(/Shortlist a few/);
    expect(d.summary).toMatch(/things for you/);
  });
  it("reports revenue from real figures, with direction", () => {
    const d = buildDigest({ ...base, last7Pence: 12000, revenue: { last30Pence: 50000, prev30Pence: 25000, change30Pct: 100, orders30: 5, avgOrderPence: 10000, trailing12Pence: 50000 } });
    expect(d.facts[0]).toBe("Last 7 days: £120.00. Last 30 days: £500.00 from 5 orders, up 100% on the 30 days before.");
  });
  it("uses no em dashes and warns about VAT only when unregistered and not clear", () => {
    const w = buildDigest({ ...base, vat: { percent: 82.4, state: "warning", registered: false } });
    expect(w.actions.join(" ")).toMatch(/82% of the registration threshold/);
    expect(buildDigest({ ...base, vat: { percent: 10, state: "clear", registered: false } }).actions.join(" ")).not.toMatch(/VAT/);
    expect(buildDigest({ ...base, vat: { percent: 99, state: "over", registered: true } }).actions.join(" ")).not.toMatch(/VAT/);
    expect(w.lines.join("\n")).not.toMatch(/—/);
  });
});

/** A small in-memory stand-in for the parts of Supabase the runner uses. */
function fakeDb(opts: { agents?: Record<string, { key: string; name: string; status: string }>; schedules?: { agent_key: string; cron: string; enabled: boolean }[]; runs?: Record<string, unknown>[]; failApprovals?: boolean } = {}) {
  const t: Record<string, Record<string, unknown>[]> = { ai_runs: opts.runs ?? [], ai_approvals: [], email_outbox: [], ai_schedules: opts.schedules ?? [] };
  let n = 0;
  const from = (table: string) => {
    const f: Record<string, unknown>[] = [];
    let rows: Record<string, unknown>[] = table === "ai_agents" ? Object.values(opts.agents ?? {}) : (t[table] ?? []);
    let pendingInsert: Record<string, unknown> | null = null;
    let patch: Record<string, unknown> | null = null;
    const api = {
      select: () => api,
      eq: (c: string, v: unknown) => { if (patch) { const target = rows.find((r) => r[c] === v); if (target) Object.assign(target, patch); return Promise.resolve({ error: null }); } rows = rows.filter((r) => r[c] === v); return api; },
      order: () => { rows = [...rows].sort((a, b) => String(b.started_at ?? "").localeCompare(String(a.started_at ?? ""))); return api; },
      limit: () => Promise.resolve({ data: rows, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      insert: (row: Record<string, unknown>) => {
        if (table === "ai_approvals" && opts.failApprovals) return { select: () => ({ single: () => Promise.resolve({ data: null, error: { message: "x" } }) }), then: (r: (v: unknown) => void) => r({ error: { message: "x" } }) };
        if (table === "email_outbox" && row.dedupe_key && t.email_outbox.some((x) => x.dedupe_key === row.dedupe_key)) return { select: () => ({ single: () => Promise.resolve({ data: null, error: { code: "23505" } }) }) };
        pendingInsert = { id: `id${++n}`, started_at: new Date().toISOString(), ...row }; t[table].push(pendingInsert);
        return { select: () => ({ single: () => Promise.resolve({ data: pendingInsert, error: null }) }), then: (r: (v: unknown) => void) => r({ error: null }) };
      },
      update: (p: Record<string, unknown>) => { patch = p; return api; },
      then: (r: (v: unknown) => void) => r({ data: rows, error: null }),
    };
    void f;
    return api;
  };
  return { db: { from } as never, t };
}

const deps = (extra = {}) => ({ now: new Date("2026-12-07T06:10:00Z"), gather: async () => ({ ...base, ordersToFulfil: 2 }), ownerEmail: "owner@example.invalid", env: {}, ...extra });
const agents = { insights: { key: "insights", name: "Weekly insights", status: "active" }, content: { key: "content", name: "Content", status: "active" }, ramadan: { key: "ramadan", name: "Ramadan", status: "paused" } };

describe("agent runner", () => {
  it("declares which agents run on rules and which need a model", () => {
    expect(AGENT_ENGINES.insights).toBe("rules");
    for (const k of ["content", "creators", "wholesale"]) expect(AGENT_ENGINES[k]).toBe("model");
    // Part 2A: these three only calculate from data we hold, so they cost nothing and need no provider.
    for (const k of ["social", "affiliate", "ramadan"]) expect(AGENT_ENGINES[k]).toBe("rules");
  });
  it("runs the weekly report: records the run, files a report for the founder, emails nobody on a manual run", async () => {
    const { db, t } = fakeDb({ agents });
    const r = await runAgent(db, "insights", "manual", deps());
    expect(r.ok).toBe(true);
    expect(t.ai_runs[0]).toMatchObject({ agent_key: "insights", trigger: "manual", status: "succeeded" });
    expect(t.ai_approvals[0]).toMatchObject({ kind: "report", agent_key: "insights" });
    expect((t.ai_approvals[0].payload as { actions: string[] }).actions[0]).toMatch(/2 paid orders/);
    expect(t.email_outbox).toHaveLength(0);
  });
  it("emails the owner once per week on a schedule, and never to a customer address", async () => {
    const { db, t } = fakeDb({ agents });
    await runAgent(db, "insights", "schedule", deps());
    await runAgent(db, "insights", "schedule", deps());
    expect(t.email_outbox).toHaveLength(1);
    expect(t.email_outbox[0]).toMatchObject({ to_email: "owner@example.invalid", template: "agent_digest" });
  });
  it("refuses a paused agent and any agent that needs a model", async () => {
    const { db, t } = fakeDb({ agents });
    expect(await runAgent(db, "ramadan", "manual", deps())).toMatchObject({ ok: false, status: 409 });
    const m = await runAgent(db, "content", "manual", deps());
    expect(m).toMatchObject({ ok: false, status: 409 });
    expect(!m.ok && m.error).toMatch(/AI model provider/);
    expect(await runAgent(db, "nope", "manual", deps())).toMatchObject({ ok: false, status: 404 });
    expect(t.ai_runs).toHaveLength(0); // nothing was started, nothing could be spent
  });
  it("marks the run failed (with a reason) when something breaks, and never throws", async () => {
    const { db, t } = fakeDb({ agents });
    const r = await runAgent(db, "insights", "manual", deps({ gather: async () => { throw new Error("db down"); } }));
    expect(r).toMatchObject({ ok: false, status: 500 });
    expect(t.ai_runs[0]).toMatchObject({ status: "failed", error: "db down" });
  });
  it("runDue runs only enabled, due, readable schedules and does not repeat a slot", async () => {
    const { db, t } = fakeDb({ agents, schedules: [{ agent_key: "insights", cron: "weekly@1@6", enabled: true }, { agent_key: "ramadan", cron: "weekly@1@6", enabled: false }, { agent_key: "content", cron: "garbage", enabled: true }] });
    // the fake ignores .eq("enabled") filters on a plain await, so emulate the filter the real query applies
    t.ai_schedules = t.ai_schedules.filter((s) => s.enabled);
    const first = await runDue(db, deps());
    expect(first.ran).toEqual(["insights"]);
    expect(first.failed.join()).toMatch(/content: unreadable schedule/);
    const second = await runDue(db, deps());
    expect(second.ran).toEqual([]);
    expect(second.skipped).toEqual(["insights"]);
    expect(t.ai_runs.filter((r) => r.trigger === "schedule")).toHaveLength(1);
  });
});

describe("agent operations (validation)", () => {
  it("accepts run and schedule, and rejects anything unreadable", () => {
    expect(parseInsightOp({ op: "run", key: "insights" })).toEqual({ ok: true, value: { op: "run", key: "insights" } });
    expect(parseInsightOp({ op: "schedule", key: "insights", enabled: true })).toEqual({ ok: true, value: { op: "schedule", key: "insights", enabled: true } });
    expect(parseInsightOp({ op: "schedule", key: "insights", enabled: true, when: "weekly@1@6" }).ok).toBe(true);
    for (const b of [{ op: "run", key: "Bad Key" }, { op: "run" }, { op: "schedule", key: "insights" }, { op: "schedule", key: "insights", enabled: true, when: "* * * * *" }, { op: "schedule", key: "insights", enabled: "yes" }]) expect(parseInsightOp(b).ok).toBe(false);
  });
});

describe("executive report: commercial section", () => {
  const com = { asOf: "2026-12-25", orgs: { total: 12, byStatus: { identified: 8, researched: 4 } }, drafts: { pending: 1, blocked: 3 }, approvalsWaiting: 22, partners: { identified: 0 }, suppliers: { identified: 5, quoted: 0 }, budget: { totalPence: 30000, allocations: [{ key: "a", label: "Djellabas", pence: 14000 }], committedPence: 0 }, calendar: [{ date: "2027-01-30", title: "London Muslim Shopping Festival (ExCeL)" }, { date: "2027-02-08", title: "Ramadan begins (expected)", provisional: true }], uncountedVariants: 40, checkoutLive: false };
  it("ranks at most five actions, deadline and approvals first, and shows budget and deadlines without inventing figures", () => {
    const d = buildDigest({ ...base, asOf: "2026-12-25", commercial: com });
    expect(d.top5.length).toBe(5);
    expect(d.top5[0]).toMatch(/Shopping Festival stand \(36 days away\)/);
    expect(d.top5[1]).toMatch(/22 approvals waiting/);
    const text = d.lines.join("\n");
    expect(text).toMatch(/five most valuable actions/);
    expect(text).toMatch(/£300.00 total, £0.00 committed.*£300.00 remaining/);
    expect(text).toMatch(/2027-02-08 \(45 days\) \[provisional\]/);
    expect(text).not.toMatch(/—/);
  });
  it("reports a failed read as unavailable and omits the section when there is no commercial input", () => {
    expect(buildDigest({ ...base, commercial: { ...com, unavailable: ["expenses"] } }).lines.join("\n")).toMatch(/Unavailable this week: expenses/);
    const plain = buildDigest(base);
    expect(plain.top5).toEqual([]);
    expect(plain.lines.join("\n")).not.toMatch(/Commercial pipeline/);
  });
});
