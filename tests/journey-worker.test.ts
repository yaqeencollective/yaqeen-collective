import { describe, expect, it } from "vitest";
import { planJourneyProposals, type SubRow } from "@/lib/journey-worker";

const now = new Date("2027-03-01T12:00:00Z");
const sub = (email: string, o: Partial<SubRow> = {}): SubRow => ({ email, status: "subscribed", confirmed_at: "2027-02-01T00:00:00Z", first_name: "Amina", unsubscribe_token: "t", ...o });
const on = { welcome: "propose", post_purchase: "propose", winback: "propose" };
const base = { config: on, subs: [sub("a@x.com")], orders: [], sends: [], doneKeys: new Set<string>(), now };

describe("journey worker planning", () => {
  it("proposes nothing while every journey is off", () => expect(planJourneyProposals({ ...base, config: {} })).toEqual([]));
  it("proposes the welcome email once, then never again (even if rejected)", () => {
    const p = planJourneyProposals(base); expect(p.map((x) => x.stepId)).toEqual(["welcome-1"]); expect(p[0].dedupeKey).toBe("welcome-1:a@x.com");
    expect(planJourneyProposals({ ...base, doneKeys: new Set(["welcome-1:a@x.com"]) })).toEqual([]);
  });
  it("never proposes to unsubscribed, bounced or unconfirmed people", () => {
    for (const status of ["unsubscribed", "bounced", "pending"]) expect(planJourneyProposals({ ...base, subs: [sub("a@x.com", { status })] })).toEqual([]);
  });
  it("respects the minimum gap from real send history", () => {
    expect(planJourneyProposals({ ...base, sends: [{ to_email: "A@x.com", created_at: "2027-02-28T12:00:00Z" }] })).toEqual([]);
  });
  it("proposes a review request to a customer 12+ days after a paid order, but not for a fully refunded order", () => {
    const o = { email: "c@x.com", paid_at: "2027-02-10T00:00:00Z", total_pence: 5000, refunded_pence: 0, payment_status: "paid" };
    expect(planJourneyProposals({ ...base, subs: [], orders: [o] }).map((x) => x.template)).toEqual(["review_request"]);
    expect(planJourneyProposals({ ...base, subs: [], orders: [{ ...o, refunded_pence: 5000 }] })).toEqual([]);
  });
  it("does not send a marketing follow-up to a customer without consent", () => {
    const o = { email: "c@x.com", paid_at: "2027-01-20T00:00:00Z", total_pence: 5000, refunded_pence: 0, payment_status: "paid" };
    expect(planJourneyProposals({ ...base, subs: [], orders: [o], doneKeys: new Set(["pp-review:c@x.com"]) })).toEqual([]);
  });
  it("caps one run at 50 proposals", () => {
    const subs = Array.from({ length: 80 }, (_, i) => sub(`u${i}@x.com`));
    expect(planJourneyProposals({ ...base, subs })).toHaveLength(50);
  });
});
