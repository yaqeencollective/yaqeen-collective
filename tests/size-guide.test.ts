import { describe, expect, it } from "vitest";
import { DEFAULT_GUIDE, cmToFtIn, formatFtIn, ftInToCm, parseSizeGuide, publicGuide, suggestSize, lengthComparison } from "../src/lib/size-guide";

describe("size guide", () => {
  it("converts between centimetres and feet and inches", () => {
    expect(formatFtIn(166)).toBe(`5'5"`); expect(formatFtIn(173)).toBe(`5'8"`); expect(formatFtIn(194)).toBe(`6'4"`); expect(cmToFtIn(180)).toEqual({ ft: 5, inch: 11 }); expect(ftInToCm(5, 10)).toBe(178);
  });
  it("starts as DRAFT: the public sees no lengths or heights until a row is confirmed", () => {
    const p = publicGuide(DEFAULT_GUIDE); expect(p.rows.every((r) => r.lengthCm === null && r.refHeightCm === null)).toBe(true);
    const c = { ...DEFAULT_GUIDE, rows: DEFAULT_GUIDE.rows.map((r) => (r.size === "M" ? { ...r, confirmed: true } : r)) };
    expect(publicGuide(c).rows.find((r) => r.size === "M")?.lengthCm).toBe(139); expect(publicGuide(c).rows.find((r) => r.size === "S")?.lengthCm).toBeNull();
  });
  it("validates admin edits: sensible ranges, unique sizes, a confirmed size needs a length and reference height", () => {
    expect(parseSizeGuide(DEFAULT_GUIDE).ok).toBe(true);
    expect(parseSizeGuide({ ...DEFAULT_GUIDE, rows: [{ ...DEFAULT_GUIDE.rows[0], lengthCm: 5 }] }).ok).toBe(false);
    expect(parseSizeGuide({ ...DEFAULT_GUIDE, rows: [DEFAULT_GUIDE.rows[0], DEFAULT_GUIDE.rows[0]] }).ok).toBe(false);
    expect(parseSizeGuide({ ...DEFAULT_GUIDE, rows: [{ ...DEFAULT_GUIDE.rows[0], confirmed: true, lengthCm: null }] }).ok).toBe(false);
    expect(parseSizeGuide({ ...DEFAULT_GUIDE, rows: [{ ...DEFAULT_GUIDE.rows[0], minHeightCm: 180, maxHeightCm: 170 }] }).ok).toBe(false);
  });
  it("only suggests from CONFIRMED sizes, and never claims a fit", () => {
    expect(suggestSize(173, DEFAULT_GUIDE)).toBeNull();
    const g = { ...DEFAULT_GUIDE, rows: DEFAULT_GUIDE.rows.map((r) => ({ ...r, confirmed: true })) };
    expect(suggestSize(173, g)?.size).toBe("M"); expect(suggestSize(182, g)?.size).toBe("L"); expect(suggestSize(210, g)?.size).toBe("XXL"); expect(suggestSize(158, g)?.size).toBe("S");
    expect(suggestSize(188, g)?.note).toMatch(/Close/);
  });
  it("compares with a garment the customer already owns", () => { expect(lengthComparison(139, 135)).toBe("4 cm longer than your garment"); expect(lengthComparison(139, 142)).toBe("3 cm shorter than your garment"); });
});
