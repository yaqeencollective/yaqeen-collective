import { describe, expect, it } from "vitest";
import { drawAlerts, type DrawState } from "../src/lib/draw-alerts";
import { COMMUNITY_DRAW_RULE } from "../src/lib/community-draw";

const base = (o: Partial<DrawState> = {}): DrawState => ({ followers: 32, milestone: 100, giveaway: { key: "community-draw-1", status: "approved", close_rule: COMMUNITY_DRAW_RULE, closes_at: COMMUNITY_DRAW_RULE.primaryClose }, counts: [{ followers: 32, as_at: "2026-12-30T12:00:00Z" }], entries: [], draws: [], ...o });
const keys = (s: DrawState, d: string) => drawAlerts(s, new Date(d)).map((a) => a.kind);
describe("Community Draw alerts", () => {
  it("says nothing when nothing needs the founder", () => expect(keys(base(), "2027-01-05T09:00:00Z")).toEqual([]));
  it("flags the milestone from the recorded count only, and once per milestone", () => {
    expect(keys(base({ followers: 99 }), "2027-01-05T09:00:00Z")).not.toContain("milestone");
    const a = drawAlerts(base({ followers: 100 }), new Date("2027-01-05T09:00:00Z")); expect(a.map((x) => x.kind)).toContain("milestone"); expect(a[0].key).toBe("draw-milestone:100");
  });
  it("flags entries that need attention, at most once a day, never counting confirmed or duplicates", () => {
    const s = base({ entries: [{ draw_status: "pending" }, { draw_status: "missing_info" }, { draw_status: "confirmed" }, { draw_status: "duplicate" }] });
    const a = drawAlerts(s, new Date("2027-01-05T09:00:00Z")).find((x) => x.kind === "attention")!; expect(a.title).toMatch(/^2 giveaway entries need/); expect(a.key).toBe("draw-attention:2027-01-05");
    expect(keys(base({ entries: [{ draw_status: "confirmed" }, { draw_status: "duplicate" }] }), "2027-01-05T09:00:00Z")).not.toContain("attention");
  });
  it("asks for the follower count when the first closing time has passed with none recorded near it", () => {
    expect(keys(base(), "2027-01-18T09:00:00Z")).toEqual(["count"]);
  });
  it("tells the founder entries are extended, then that the draw is due at the final date", () => {
    const near = base({ counts: [{ followers: 96, as_at: "2027-01-17T20:00:00Z" }] });
    expect(keys(near, "2027-01-18T09:00:00Z")).toContain("extended"); expect(keys(near, "2027-01-18T09:00:00Z")).not.toContain("due");
    expect(keys(near, "2027-01-24T21:30:00Z")).toContain("due");
  });
  it("says the draw is due once entries close at the first date if 100 was reached", () => {
    const met = base({ followers: 104, counts: [{ followers: 104, as_at: "2027-01-16T10:00:00Z" }] }); expect(keys(met, "2027-01-17T21:30:00Z")).toContain("due"); expect(keys(met, "2027-01-17T20:00:00Z")).not.toContain("due");
  });
  it("asks the founder to contact winners until each is marked notified", () => {
    const d = base({ giveaway: { key: "community-draw-1", status: "drawn", close_rule: COMMUNITY_DRAW_RULE, closes_at: COMMUNITY_DRAW_RULE.primaryClose }, draws: [{ prize_key: "shemagh", notified_at: null, fulfilment: "not_started" }, { prize_key: "kufi", notified_at: "2027-01-18T10:00:00Z", fulfilment: "contacted" }] });
    const a = drawAlerts(d, new Date("2027-01-18T12:00:00Z")).find((x) => x.kind === "winners")!; expect(a.title).toMatch(/still needs contacting/);
    expect(keys({ ...d, draws: d.draws.map((x) => ({ ...x, notified_at: "2027-01-18T10:00:00Z" })) }, "2027-01-18T12:00:00Z")).not.toContain("winners");
  });
});
