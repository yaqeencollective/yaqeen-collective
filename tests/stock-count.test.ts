import { describe, expect, it } from "vitest";
import { type CountRow, parseCount, parseCsv, planImport, proposeSku, readiness, statusOf, toCsv } from "../src/lib/stock-count";
import { parseInventoryOp } from "../src/lib/admin-commerce";
import { availabilityOf, variantAvailability } from "../src/lib/availability";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, over: Partial<CountRow> = {}): CountRow => ({ id: id(n), handle: "kufi", product: "Masri Kufi", variant: "Black", sku: null, lifecycle: "live", sellable: true, onHand: null, reserved: 0, threshold: 3, ...over });

describe("status", () => {
  it("never calls an uncounted variant sellable", () => {
    expect(statusOf(row(1))).toBe("uncounted");
    expect(statusOf(row(1, { onHand: 0 }))).toBe("out");
    expect(statusOf(row(1, { onHand: 3 }))).toBe("low");
    expect(statusOf(row(1, { onHand: 9 }))).toBe("in");
    expect(statusOf(row(1, { onHand: 5, reserved: 5 }))).toBe("out");
    expect(statusOf(row(1, { sellable: false, onHand: 9 }))).toBe("not_for_sale");
  });
  it("counts how many sellable variants still need a count", () => {
    const r = readiness([row(1), row(2, { onHand: 4, sku: "A" }), row(3, { sellable: false })]);
    expect(r).toEqual({ sellable: 2, counted: 1, uncounted: 1, missingSku: 1 });
  });
});

describe("uncounted stock is not purchasable", () => {
  const base = { lifecycle: "live" as const, purchasable: true, preorderEnabled: false, lowStockThreshold: 3 };
  it("is launching soon, never sold out and never buyable", () => {
    const a = availabilityOf({ ...base, inventory: null, flag: false, uncounted: true });
    expect(a.state).toBe("launching_soon");
    expect(a.canPurchase).toBe(false);
  });
  it("a counted variant is unaffected", () => {
    expect(availabilityOf({ ...base, inventory: 5, flag: true, uncounted: false }).canPurchase).toBe(true);
    expect(availabilityOf({ ...base, inventory: 0, flag: false, uncounted: false }).state).toBe("sold_out");
  });
  it("pre-order stays available when the owner switched it on", () => {
    expect(availabilityOf({ ...base, preorderEnabled: true, inventory: null, flag: true, uncounted: true }).state).toBe("preorder");
    expect(availabilityOf({ ...base, preorderEnabled: true, inventory: null, flag: true, uncounted: true }).canPurchase).toBe(true);
    expect(availabilityOf({ ...base, preorderEnabled: true, inventory: null, flag: false, uncounted: true }).canPurchase).toBe(false);   // switched off for this variant
  });
  it("is derived from the variant flag", () => {
    const product = { ...base, availableForSale: false, variants: [] } as never;
    expect(variantAvailability(product, { id: "v", title: "x", availableForSale: false, uncounted: true } as never).canPurchase).toBe(false);
  });
});

describe("sku suggestion", () => {
  it("is stable, readable and unique", () => {
    const taken = new Set<string>();
    expect(proposeSku("masri-banded-kufi", "Default", taken)).toBe("YQ-MASRIBANDEDK");
    expect(proposeSku("masri-banded-kufi", "Default", taken)).toBe("YQ-MASRIBANDEDK-2");
    expect(proposeSku("white-thobe", "58", taken)).toBe("YQ-WHITETHOBE-58");
  });
});

describe("counts", () => {
  it("accepts only whole numbers from 0 to 100,000", () => {
    expect(parseCount("0")).toBe(0);
    expect(parseCount(" 12 ")).toBe(12);
    for (const bad of ["", "-1", "1.5", "abc", "100001", "1e3", "٣"]) expect(parseCount(bad)).toBeNull();
  });
});

describe("csv", () => {
  it("round-trips commas, quotes and line breaks", () => {
    const t = parseCsv('a,b\r\n"x, y","say ""hi"""\n\n1,2');
    expect(t).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["1", "2"]]);
  });
  it("export leaves counted blank and neutralises formulas", () => {
    const out = toCsv([row(1, { product: "=HYPERLINK(1)", onHand: 4 })]);
    const [head, line] = out.trim().split("\r\n");
    expect(head).toBe("variant_id,product,variant,sku,on_hand,counted");
    expect(line).toContain("'=HYPERLINK(1)");
    expect(line.endsWith(",4,")).toBe(true);
  });
});

describe("import plan", () => {
  const rows = [row(1, { sku: "YQ-A", onHand: 2 }), row(2, { variant: "White" }), row(3, { variant: "Grey", onHand: 7 })];
  const sheet = (...lines: string[]) => ["variant_id,product,variant,sku,on_hand,counted", ...lines].join("\n");

  it("changes only rows whose counted value differs, and leaves blanks alone", () => {
    const p = planImport(sheet(`${id(1)},,,YQ-A,2,5`, `${id(2)},,,,,0`, `${id(3)},,,,7,7`, `${id(3).replace(/3$/, "9")},,,,,1`), rows);
    expect(p.changes.map((c) => [c.variantId, c.countAfter])).toEqual([[id(1), 5], [id(2), 0]]);
    expect(p.unchanged).toBe(1);
    expect(p.skipped).toHaveLength(1);
  });
  it("matches by SKU when there is no variant id", () => {
    const p = planImport("sku,counted\nyq-a,9", rows);
    expect(p.changes).toHaveLength(1);
    expect(p.changes[0].countAfter).toBe(9);
  });
  it("skips, never guesses: bad numbers, duplicates, unknown rows", () => {
    const p = planImport(sheet(`${id(1)},,,,,-4`, `${id(2)},,,,,2.5`, `${id(2)},,,,,3`, `nope,,,,,1`), rows);
    expect(p.changes).toHaveLength(0);
    expect(p.skipped.map((s) => s.line)).toEqual([2, 3, 4, 5]);
  });
  it("rejects a sheet without a counted column", () => {
    expect(planImport("variant_id,sku\n1,2", rows).error).toMatch(/counted/);
    expect(planImport("", rows).error).toBeTruthy();
  });
  it("refuses a sku already in use", () => {
    const p = planImport(sheet(`${id(2)},,,YQ-A,,3`), rows);
    expect(p.changes).toHaveLength(0);
    expect(p.skipped[0].reason).toMatch(/already used/);
  });
});

describe("bulk operation validation", () => {
  const ok = (rows: unknown) => parseInventoryOp({ op: "bulk", rows });
  it("accepts counts and skus", () => {
    const p = ok([{ variantId: id(1), count: 4 }, { variantId: id(2), sku: "YQ-B" }, { variantId: id(3), count: 0, sku: "YQ-C" }]);
    expect(p.ok).toBe(true);
  });
  it("refuses negatives, fractions, duplicates, empty rows, bad ids and bad skus", () => {
    for (const rows of [[{ variantId: id(1), count: -1 }], [{ variantId: id(1), count: 1.5 }], [{ variantId: id(1), count: 1 }, { variantId: id(1), count: 2 }], [{ variantId: id(1) }], [{ variantId: "x", count: 1 }], [{ variantId: id(1), sku: "bad sku!" }], [], [{ variantId: id(1), count: 100001 }]]) {
      expect(ok(rows).ok).toBe(false);
    }
  });
  it("caps a batch at 500 rows", () => {
    expect(ok(Array.from({ length: 501 }, (_, i) => ({ variantId: id(i + 1), count: 1 }))).ok).toBe(false);
  });
});
