import { describe, expect, it } from "vitest";
import { DEFAULT_JOURNEY_CONFIG, dueSteps, parseJourneyConfig, type Person } from "@/lib/journeys";

const now = new Date("2027-03-01T12:00:00Z");
const p = (o: Partial<Person> = {}): Person => ({ email: "a@example.com", consent: true, unsubscribed: false, suppressed: false, triggerAt: "2027-02-01T00:00:00Z", done: [], recentSends: [], ...o });
const on = parseJourneyConfig({ welcome: "propose", post_purchase: "propose", winback: "propose" });
describe("journeys", () => {
  it("are all off by default and never due", () => { expect(DEFAULT_JOURNEY_CONFIG.welcome).toBe("off"); expect(dueSteps("welcome", p(), DEFAULT_JOURNEY_CONFIG, now)).toEqual([]); });
  it("propose the welcome step for a consenting subscriber", () => { expect(dueSteps("welcome", p(), on, now)).toEqual([{ journey: "welcome", stepId: "welcome-1", template: "welcome", mode: "propose" }]); });
  it("never propose to unsubscribed, suppressed or non-consenting people (marketing)", () => {
    expect(dueSteps("welcome", p({ unsubscribed: true }), on, now)).toEqual([]);
    expect(dueSteps("welcome", p({ suppressed: true }), on, now)).toEqual([]);
    expect(dueSteps("welcome", p({ consent: false }), on, now)).toEqual([]);
  });
  it("sends the review request without marketing consent, but not the marketing follow-up", () => {
    expect(dueSteps("post_purchase", p({ consent: false, triggerAt: "2027-02-10T00:00:00Z" }), on, now).map((d) => d.template)).toEqual(["review_request"]);
    expect(dueSteps("post_purchase", p({ consent: false, triggerAt: "2027-01-20T00:00:00Z", done: ["pp-review"] }), on, now)).toEqual([]);
  });
  it("waits until the step is due, runs in order, and skips finished steps", () => {
    expect(dueSteps("post_purchase", p({ triggerAt: "2027-02-25T00:00:00Z" }), on, now)).toEqual([]);
    expect(dueSteps("post_purchase", p({ triggerAt: "2027-01-20T00:00:00Z", done: ["pp-review"] }), on, now)[0].template).toBe("retention");
  });
  it("respects the minimum gap and weekly cap", () => {
    expect(dueSteps("welcome", p({ recentSends: ["2027-02-28T12:00:00Z"] }), on, now)).toEqual([]);
    expect(dueSteps("welcome", p({ recentSends: ["2027-02-24T00:00:00Z", "2027-02-26T00:00:00Z"] }), { ...on, minGapDays: 1 }, now)).toEqual([]);
  });
  it("cancels win-back when the person has been active since", () => {
    expect(dueSteps("winback", p({ triggerAt: "2026-10-01T00:00:00Z" }), on, now)).toHaveLength(1);
    expect(dueSteps("winback", p({ triggerAt: "2026-10-01T00:00:00Z", activeSince: "2027-01-01T00:00:00Z" }), on, now)).toEqual([]);
  });
});
