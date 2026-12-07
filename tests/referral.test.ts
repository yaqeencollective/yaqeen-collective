import { describe, expect, it } from "vitest";
import { creatorPerformance, creditable, freshRef, parseRefCode } from "../src/lib/referral";

describe("referral codes", () => {
  it("accepts only well-formed codes, lower-cased", () => {
    expect(parseRefCode(" Amina_K ")).toBe("amina_k");
    for (const bad of [undefined, null, 5, "", "a", "has space", "-x", "x".repeat(33), "<script>"]) expect(parseRefCode(bad)).toBeNull();
  });
  it("remembers a code for 30 days and no longer", () => {
    const now = 1_800_000_000_000, day = 86_400_000;
    expect(freshRef({ code: "amina_k", at: now - 29 * day }, now)).toBe("amina_k");
    expect(freshRef({ code: "amina_k", at: now - 31 * day }, now)).toBeNull();
    expect(freshRef({ code: "amina_k", at: now + 10 * day }, now)).toBeNull();
    expect(freshRef({ code: "BAD CODE", at: now }, now)).toBeNull();
    expect(freshRef("junk", now)).toBeNull();
  });
  it("credits only agreed or active creators", () => {
    expect(["prospect", "contacted", "agreed", "active", "paused", "ended"].filter((status) => creditable({ status }))).toEqual(["agreed", "active"]);
  });
});
describe("creatorPerformance", () => {
  it("sums net revenue after refunds and works out commission only where a rate is agreed", () => {
    const r = creatorPerformance(
      [{ code: "a", commission_bps: 1000, status: "active" }, { code: "b", commission_bps: null, status: "agreed" }, { code: "c", commission_bps: 500, status: "active" }],
      [{ creator_code: "a", total_pence: 5000, refunded_pence: 1000 }, { creator_code: "a", total_pence: 3000, refunded_pence: 0 }, { creator_code: "b", total_pence: 2000, refunded_pence: 0 }],
    );
    expect(r).toEqual([{ code: "a", orders: 2, revenuePence: 7000, commissionPence: 700 }, { code: "b", orders: 1, revenuePence: 2000, commissionPence: null }, { code: "c", orders: 0, revenuePence: 0, commissionPence: 0 }]);
  });
  it("never goes negative on a fully refunded order", () => {
    expect(creatorPerformance([{ code: "a", commission_bps: 1000, status: "active" }], [{ creator_code: "a", total_pence: 1000, refunded_pence: 1500 }])[0].revenuePence).toBe(0);
  });
});
