import { describe, expect, it } from "vitest";
import { applySettings, getCampaign, parseCampaignSettings, acceptsRegistration, redemptionOpen, type Campaign } from "../src/lib/campaign";
import { checkPreorder, deliveryEstimate, isStripeTestKey } from "../src/lib/preorder";

const base = getCampaign("winter-drop") as Campaign;
const open = applySettings(base, { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499, datesConfirmed: true, countdownAt: "2027-02-10", perCustomerLimit: 2 });
const env = { stripeKey: "sk_test_abc", capacityRow: { capacity: 10, allocated: 3 } };
const sel = { colour: "Black", size: "M", quantity: 1 };

describe("paid pre-order rules (test mode only, nothing takes money)", () => {
  it("opens only in the pre-order state with the switch on, a price, a test key and room", () => {
    expect(checkPreorder(open, sel, env)).toEqual({ ok: true, unitPence: 4499 });
    expect(checkPreorder(base, sel, env)).toMatchObject({ ok: false, reason: "not_open" });
    expect(checkPreorder({ ...open, redemptionEnabled: false }, sel, env)).toMatchObject({ ok: false, reason: "not_open" });
    expect(checkPreorder({ ...open, preorderPence: null }, sel, env)).toMatchObject({ ok: false, reason: "no_price" });
    expect(checkPreorder(open, sel, { ...env, stripeKey: "sk_live_abc" })).toMatchObject({ ok: false, reason: "live_key_locked" });
    expect(checkPreorder(open, sel, { ...env, stripeKey: undefined })).toMatchObject({ ok: false, reason: "live_key_locked" });
  });
  it("never sells 'Not sure', an unknown colour or size, or more than the per-order limit, and refuses when capacity is not set or full", () => {
    expect(checkPreorder(open, { ...sel, size: "Not sure" }, env)).toMatchObject({ ok: false, reason: "bad_selection" });
    expect(checkPreorder(open, { ...sel, colour: "Pink" }, env)).toMatchObject({ ok: false, reason: "bad_selection" });
    expect(checkPreorder(open, { ...sel, quantity: 3 }, env)).toMatchObject({ ok: false, reason: "limit" });
    expect(checkPreorder(open, { ...sel, quantity: 1.5 }, env)).toMatchObject({ ok: false, reason: "limit" });
    expect(checkPreorder(open, sel, { ...env, capacityRow: null })).toMatchObject({ ok: false, reason: "no_capacity_set" });
    expect(checkPreorder(open, { ...sel, quantity: 2 }, { ...env, capacityRow: { capacity: 4, allocated: 3 } })).toMatchObject({ ok: false, reason: "no_room" });
  });
  it("only a test key counts as test mode", () => { expect(isStripeTestKey("sk_test_x")).toBe(true); expect(isStripeTestKey("rk_test_x")).toBe(true); expect(isStripeTestKey("sk_live_x")).toBe(false); expect(isStripeTestKey("")).toBe(false); });
  it("delivery wording comes only from a confirmed date", () => {
    expect(deliveryEstimate(open)).toContain("10 February 2027"); expect(deliveryEstimate({ datesConfirmed: false, countdownAt: "2027-02-10" })).toBeNull(); expect(deliveryEstimate({ datesConfirmed: true, countdownAt: null })).toBeNull();
  });
  it("the dashboard cannot open paid pre-orders without a price and a confirmed delivery date, and registration is not open in that state", () => {
    expect(parseCampaignSettings({ "winter-drop": { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499 } }).ok).toBe(false);
    expect(parseCampaignSettings({ "winter-drop": { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499, datesConfirmed: true, countdownAt: "2027-02-10" } }).ok).toBe(true);
    expect(parseCampaignSettings({ "winter-drop": { state: "register_interest", redemptionEnabled: true } }).ok).toBe(false);
    expect(acceptsRegistration(open)).toBe(false); expect(redemptionOpen(open)).toBe(false);   // early-access link purchases are a different state
  });
});
