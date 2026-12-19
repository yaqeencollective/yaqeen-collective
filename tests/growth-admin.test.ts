import { describe, expect, it } from "vitest";
import { parseGrowthOp, planAgenda } from "../src/lib/growth";

const id = "123e4567-e89b-12d3-a456-426614174000";
describe("parseGrowthOp", () => {
  it("accepts a creator, normalising the code and converting commission to basis points", () => {
    const r = parseGrowthOp({ op: "creator.add", code: " Amina_K ", name: "Amina", platform: "tiktok", commissionPct: "12.5" });
    expect(r).toMatchObject({ ok: true, value: { code: "amina_k", platform: "tiktok", commissionBps: 1250 } });
  });
  it("leaves commission empty until agreed", () => { expect(parseGrowthOp({ op: "creator.add", code: "ab", name: "X" })).toMatchObject({ ok: true, value: { commissionBps: null } }); });
  it("refuses bad codes, commission above 50%, unknown platforms, long text", () => {
    for (const bad of [{ code: "A" }, { code: "has space" }, { code: "ok", commissionPct: 60 }, { code: "ok", commissionPct: -1 }, { code: "ok", platform: "myspace" }, { code: "ok", notes: "x".repeat(1001) }, { code: "ok", name: "" }])
      expect(parseGrowthOp({ op: "creator.add", name: "N", ...bad }).ok).toBe(false);
  });
  it("validates statuses, ids and real calendar dates", () => {
    expect(parseGrowthOp({ op: "creator.status", id, status: "active" }).ok).toBe(true);
    expect(parseGrowthOp({ op: "creator.status", id, status: "paid" }).ok).toBe(false);
    expect(parseGrowthOp({ op: "plan.status", id: "x", status: "done" }).ok).toBe(false);
    expect(parseGrowthOp({ op: "plan.add", dueOn: "2027-02-08", channel: "ops", title: "Check" }).ok).toBe(true);
    expect(parseGrowthOp({ op: "plan.add", dueOn: "2027-02-30", channel: "ops", title: "Check" }).ok).toBe(false);
    expect(parseGrowthOp({ op: "plan.add", dueOn: "2027-02-08", channel: "fax", title: "Check" }).ok).toBe(false);
    expect(parseGrowthOp({ op: "nope" }).ok).toBe(false);
  });
});
describe("planAgenda", () => {
  it("lists open tasks soonest first and flags overdue ones", () => {
    const a = planAgenda([{ due_on: "2027-02-01", status: "planned" }, { due_on: "2026-12-01", status: "drafted" }, { due_on: "2026-11-01", status: "done" }], "2026-12-07");
    expect(a.map((x) => x.due_on)).toEqual(["2026-12-01", "2027-02-01"]); expect(a.map((x) => x.overdue)).toEqual([true, false]);
  });
});
