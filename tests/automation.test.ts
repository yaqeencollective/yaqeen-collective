import { describe, it, expect } from "vitest";
import { DEFAULT_AUTOMATION, parseAutomation, marketingDecision, agentMayRun, levelOf, type AutomationConfig, type Candidate } from "@/lib/automation";

const now = new Date("2027-01-10T10:00:00Z");
const ok: AutomationConfig = { ...DEFAULT_AUTOMATION, approvedAt: "2027-01-09T00:00:00Z", journeys: { welcome: true } };
const cand = (o: Partial<Candidate> = {}): Candidate => ({ journey: "welcome", category: "welcome", recipient: { email: "a@x.com", status: "subscribed", confirmedAt: "2027-01-01", unsubscribedAt: null }, ...o });

describe("automation controls", () => {
  it("allows a confirmed subscriber inside the approved rules", () => expect(marketingDecision(ok, cand(), [], now).ok).toBe(true));
  it("sends nothing before the rules are approved, or while paused, or when the journey is off", () => {
    expect(marketingDecision({ ...ok, approvedAt: null }, cand(), [], now).ok).toBe(false);
    expect(marketingDecision({ ...ok, paused: true }, cand(), [], now).reason).toMatch(/Emergency/);
    expect(marketingDecision({ ...ok, journeys: {} }, cand(), [], now).ok).toBe(false);
  });
  it("never sends to unsubscribed, pending, unconfirmed, bounced or test contacts", () => {
    for (const r of [{ status: "unsubscribed" }, { status: "pending" }, { status: "bounced" }, { confirmedAt: null }, { unsubscribedAt: "2027-01-02" }, { test: true }]) {
      expect(marketingDecision(ok, cand({ recipient: { ...cand().recipient, ...r } }), [], now).ok).toBe(false);
    }
  });
  it("applies the weekly cap and the minimum gap across journeys", () => {
    const two = [{ toEmail: "a@x.com", at: "2027-01-05T10:00:00Z" }, { toEmail: "a@x.com", at: "2027-01-07T10:00:00Z" }];
    expect(marketingDecision(ok, cand(), two, now).reason).toMatch(/2 promotional emails in 7 days/);
    expect(marketingDecision(ok, cand(), [{ toEmail: "a@x.com", at: "2027-01-09T10:00:00Z" }], now).reason).toMatch(/within 3 days/);
    expect(marketingDecision(ok, cand(), [{ toEmail: "b@x.com", at: "2027-01-09T10:00:00Z" }], now).ok).toBe(true);
  });
  it("respects stock, unapproved discounts, recent purchases and the daily cap", () => {
    expect(marketingDecision(ok, cand({ productAvailable: false }), [], now).ok).toBe(false);
    expect(marketingDecision(ok, cand({ hasUnapprovedDiscount: true }), [], now).ok).toBe(false);
    expect(marketingDecision(ok, cand({ hadPurchaseSince: true }), [], now).ok).toBe(false);
    expect(marketingDecision(ok, cand(), [], now, ok.dailyEmailCap).ok).toBe(false);
  });
  it("treats unknown actions as RED and RED as never automatic", () => {
    expect(levelOf("buy_stock")).toBe("red"); expect(levelOf("something_new")).toBe("red"); expect(levelOf("research")).toBe("green");
    expect(agentMayRun(ok, "x", "red").ok).toBe(false);
    expect(agentMayRun({ ...ok, paused: true }, "x", "amber").ok).toBe(false);
    expect(agentMayRun({ ...ok, paused: true }, "x", "green").ok).toBe(true);
    expect(agentMayRun({ ...ok, approvedAt: null }, "x", "amber").ok).toBe(false);
  });
  it("parses safely and keeps conservative defaults", () => {
    expect(parseAutomation(null)).toEqual(DEFAULT_AUTOMATION);
    const p = parseAutomation({ maxPromoPerWeek: 99, spendLimitPence: 999999, approvedAudiences: [], agents: { "bad key!": true, content: false } });
    expect(p.maxPromoPerWeek).toBe(7); expect(p.spendLimitPence).toBe(5000); expect(p.approvedAudiences).toEqual(["confirmed_subscribers"]); expect(p.agents).toEqual({ content: false });
  });
});
