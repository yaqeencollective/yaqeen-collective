import { describe, expect, it } from "vitest";
import { CHECKS, STAGES, applyReadiness, emptyReadiness, parseReadinessPatch, publicationBlockers, readReadiness } from "@/lib/readiness";
import { UNAVAILABLE_LABEL, availabilityOf } from "@/lib/availability";
import { futureFeaturesPublic } from "@/lib/launch-flags";

const allTicked = () => applyReadiness(null, { stage: "ready_for_publication", checks: Object.fromEntries(CHECKS.map(([id]) => [id, true])) });

describe("readiness stages and gate", () => {
  it("has the fourteen agreed stages in order", () => {
    expect(STAGES.map(([id]) => id)).toEqual(["researching", "supplier_identified", "awaiting_quotation", "sample_requested", "sample_received", "quality_assessment", "commercial_assessment", "approved_for_purchase", "stock_ordered", "stock_received", "photography_required", "ready_for_publication", "published", "retired"]);
  });
  it("blocks a product with no record, or with any check missing", () => {
    expect(publicationBlockers(null, 3)).toHaveLength(1);
    expect(publicationBlockers(emptyReadiness(), 3)).toHaveLength(CHECKS.length);
    const r = allTicked(); r.checks.priceApproved = false;
    expect(publicationBlockers(r, 3)).toEqual([CHECKS.find(([id]) => id === "priceApproved")![1]]);
  });
  it("needs a counted quantity from the database even when every check is ticked", () => {
    expect(publicationBlockers(allTicked(), 0)).toHaveLength(1);
    expect(publicationBlockers(allTicked(), 1)).toEqual([]);
  });
  it("never allows a retired product", () => {
    const r = allTicked(); r.stage = "retired";
    expect(publicationBlockers(r, 5)).toContain("Retired products cannot be put on sale");
  });
  it("validates patches and tolerates malformed stored data", () => {
    expect(parseReadinessPatch({ stage: "nope" }).ok).toBe(false);
    expect(parseReadinessPatch({ checks: { bogus: true } }).ok).toBe(false);
    expect(parseReadinessPatch({ checks: { specsConfirmed: "yes" } }).ok).toBe(false);
    expect(parseReadinessPatch({ handle: "x" }).ok).toBe(false);
    expect(parseReadinessPatch({ stage: "sample_received" }).ok).toBe(true);
    expect(readReadiness({ readiness: "garbage" })).toBeNull();
    expect(readReadiness({ readiness: { stage: "weird", checks: { specsConfirmed: "yes" } } })?.stage).toBe("researching");
    expect(readReadiness({})).toBeNull();
  });
});

describe("launch switch and honest labels", () => {
  it("keeps every future feature hidden in the shipped config", () => {
    expect(futureFeaturesPublic()).toBe(false);
  });
  it("an existing product awaiting a stock count reads Currently unavailable, never Sold out or Launching soon", () => {
    const base = { lifecycle: "live" as const, purchasable: true, preorderEnabled: false, lowStockThreshold: 3, flag: false };
    const a = availabilityOf({ ...base, inventory: null, uncounted: true });
    expect(a.label).toBe(UNAVAILABLE_LABEL);
    expect(a.canPurchase).toBe(false);
    expect(availabilityOf({ ...base, inventory: 0 }).label).toBe("Sold out");
    expect(availabilityOf({ ...base, lifecycle: "coming_soon" }).label).toBe("Coming soon");
  });
});

describe("contingency mode", () => {
  it("is off in the shipped config", async () => {
    const { enquiriesOnly } = await import("@/lib/launch-flags");
    expect(enquiriesOnly()).toBe(false);
  });
});
