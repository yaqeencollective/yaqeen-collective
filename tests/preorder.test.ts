import { describe, expect, it } from "vitest";
import { applySettings, getCampaign, parseCampaignSettings, acceptsRegistration, redemptionOpen, type Campaign } from "../src/lib/campaign";

const base = getCampaign("winter-drop") as Campaign;
const open = applySettings(base, { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499, datesConfirmed: true, countdownAt: "2027-02-10", perCustomerLimit: 2 });

describe("pre-order launch state", () => {
  it("the dashboard cannot open paid pre-orders without a price (a delivery date is optional), and free registration stays open beside paid pre-orders", () => {
    expect(parseCampaignSettings({ "winter-drop": { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499 } }).ok).toBe(true);
    expect(parseCampaignSettings({ "winter-drop": { state: "preorder_open", redemptionEnabled: true } }).ok).toBe(false);
    expect(parseCampaignSettings({ "winter-drop": { state: "preorder_open", redemptionEnabled: true, preorderPence: 4499, datesConfirmed: true, countdownAt: "2027-02-10" } }).ok).toBe(true);
    expect(parseCampaignSettings({ "winter-drop": { state: "register_interest", redemptionEnabled: true } }).ok).toBe(false);
    expect(acceptsRegistration({ ...open, registrationOpen: true })).toBe(true); expect(acceptsRegistration({ ...open, registrationOpen: false })).toBe(false); expect(redemptionOpen(open)).toBe(false);   // early-access link purchases are a different state
  });
});
