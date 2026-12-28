import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, parsePlan, purchasingPlan, supplierSheetCsv } from "../src/lib/winter-inventory";

describe("winter purchasing plan", () => {
  it("starts as the founder's 13-garment plan: 3 modelling samples kept apart from 10 customer units", () => {
    const rows = purchasingPlan(DEFAULT_PLAN, {}, {}, {});
    expect(rows.reduce((a, r) => a + r.modelling, 0)).toBe(3); expect(rows.reduce((a, r) => a + r.planned, 0)).toBe(10);
    expect(rows.find((r) => r.colour === "Black")).toMatchObject({ planned: 6, received: 0, sellableNow: 0, additionalNeeded: 0 });   // nothing is sellable until physically received
  });
  it("asks for more only when pre-orders exceed what is planned or ordered; registrations never commit", () => {
    const rows = purchasingPlan({ ...DEFAULT_PLAN, colours: { ...DEFAULT_PLAN.colours, Navy: { modelling: 1, customerPlanned: 2, customerOrdered: 3, customerReceived: 0 } } }, { Black: 8, Navy: 3 }, { Black: 40, Navy: 9 }, { Black: 12 });
    expect(rows.find((r) => r.colour === "Black")).toMatchObject({ allocated: 8, additionalNeeded: 2, registrations: 40, strongIntent: 12 });
    expect(rows.find((r) => r.colour === "Navy")).toMatchObject({ coverage: 3, additionalNeeded: 0 });
    expect(rows.find((r) => r.colour === "Charcoal grey")?.additionalNeeded).toBe(0);
  });
  it("sellable stock is what has physically arrived minus what is allocated", () => {
    const p = { ...DEFAULT_PLAN, colours: { Black: { modelling: 1, customerPlanned: 6, customerOrdered: 6, customerReceived: 6 } } };
    expect(purchasingPlan(p, { Black: 4 }, {}, {})[0].sellableNow).toBe(2);
  });
  it("validates edits and exports a supplier sheet by colour and size", () => {
    expect(parsePlan(DEFAULT_PLAN).ok).toBe(true); expect(parsePlan({ colours: { Black: { modelling: -1 } } }).ok).toBe(false); expect(parsePlan({ colours: { Black: { customerOrdered: 2, customerReceived: 5 } } }).ok).toBe(false);
    const csv = supplierSheetCsv(purchasingPlan(DEFAULT_PLAN, { Black: 3 }, {}, {}), { Black: { M: 2, L: 1 } });
    expect(csv).toContain('"Black","M","2","1","6","0"'); expect(csv.split("\n")[0]).toContain("Pre-orders held or paid");
  });
});
