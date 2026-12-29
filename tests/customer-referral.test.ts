import { describe, expect, it } from "vitest";
import { DEFAULT_REFERRAL, isReferralCode, newReferralCode, parseReferralConfig, personKey, qualifyReferral, referralsLive } from "@/lib/customer-referral";

const live = parseReferralConfig({ enabled: true, approved: true });
const base = { config: live, referrerEmail: "a@example.com", friendEmail: "b@example.com", friendOrder: { netPence: 5000, paidAt: "2027-01-01T10:00:00Z" }, friendPriorPaidOrders: 0, referrerRewardsSoFar: 0, friendAlreadyReferred: false, now: new Date("2027-01-20T00:00:00Z"), profitable: true };
describe("customer referrals", () => {
  it("is off until enabled and approved", () => { expect(referralsLive(DEFAULT_REFERRAL)).toBe(false); expect(referralsLive({ ...live, approved: false })).toBe(false); expect(referralsLive(live)).toBe(true); });
  it("makes valid codes", () => { expect(isReferralCode(newReferralCode())).toBe(true); expect(isReferralCode("friend-1")).toBe(false); });
  it("qualifies a clean first order after the refund window", () => { const r = qualifyReferral(base); expect(r.qualified).toBe(true); expect(r.friendOffPence).toBe(500); expect(r.referrerCreditPence).toBe(500); });
  it("blocks self-referral including gmail aliases", () => { expect(personKey("A.B+x@gmail.com")).toBe(personKey("ab@googlemail.com")); expect(qualifyReferral({ ...base, referrerEmail: "a.b@gmail.com", friendEmail: "ab+1@gmail.com" }).qualified).toBe(false); });
  it("blocks inside the refund window, repeat customers, repeats, caps, small orders and unprofitable offers", () => {
    expect(qualifyReferral({ ...base, now: new Date("2027-01-05T00:00:00Z") }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, friendPriorPaidOrders: 1 }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, friendAlreadyReferred: true }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, referrerRewardsSoFar: 10 }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, friendOrder: { netPence: 3999, paidAt: "2027-01-01T10:00:00Z" } }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, profitable: false }).qualified).toBe(false);
    expect(qualifyReferral({ ...base, friendOrder: null }).reasons.join()).toMatch(/not paid/);
  });
});

import { friendCodeFromSession } from "@/lib/customer-referral";
describe("friend code from a Stripe session", () => {
  it("finds only FRIEND codes in expanded discounts", () => {
    expect(friendCodeFromSession({ discounts: [{ promotion_code: { code: "WINTER-AAAAA-BBBBB" } }, { promotion_code: { code: "FRIEND-ABC234" } }] })).toBe("FRIEND-ABC234");
    expect(friendCodeFromSession({ discounts: [{ promotion_code: "promo_123" }] })).toBeNull();
    expect(friendCodeFromSession({})).toBeNull();
  });
});
