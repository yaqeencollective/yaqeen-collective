import { describe, expect, it } from "vitest";
import { checkClaims, type ClaimsCtx } from "@/lib/claims-check";
const base: ClaimsCtx = { winterState: "preorder_open", winterPublic: true, supplierCapacityNote: "", customerUnitsOrdered: 0, whatsappFollowers: null, whatsappFollowersAt: null,
  giveaways: [{ name: "Yaqeen Ramadan community giveaway", status: "draft", opens_at: "2027-01-29T18:00:00Z", closes_at: null, prize_confirmed: false }],
  corpus: [{ id: "a", title: "x", text: "Pre-order is open. Our first giveaway opens at 100 followers.", date: "2027-01-01" }] };
describe("commercial claims check", () => {
  it("flags open paid pre-orders without confirmed supplier capacity, an unmatched milestone giveaway, unconfirmed prize and unknown follower count", () => {
    const k = checkClaims(base).map((f) => f.key); expect(k).toEqual(expect.arrayContaining(["winter-supplier", "giveaway-missing", "giveaway-dates", "prize", "followers"]));
  });
  it("flags posts advertising pre-orders when the campaign is not open, and is quiet when everything agrees", () => {
    expect(checkClaims({ ...base, winterState: "register_interest" }).some((f) => f.key === "winter-state")).toBe(true);
    const ok = checkClaims({ ...base, supplierCapacityNote: "Confirmed with supplier", customerUnitsOrdered: 4, whatsappFollowers: 40, giveaways: [{ name: "First shemagh giveaway (100 followers)", status: "draft", opens_at: null, closes_at: null, prize_confirmed: true }] });
    expect(ok).toEqual([]);
  });
});
