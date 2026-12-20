import { describe, expect, it } from "vitest";
import { emptyReadiness, founderStatus, margins, parseCommercialPatch, readCommercial, type Readiness, type Stage } from "@/lib/readiness";
import { isPrivateProduct } from "@/lib/launch-flags";

const at = (stage: Stage): Readiness => emptyReadiness(stage);

describe("founder statuses", () => {
  it("derives the seven statuses", () => {
    const live = { status: "active", lifecycle: "live", tags: [] as string[] };
    expect(founderStatus(live, at("published"))).toBe("published");
    expect(founderStatus({ ...live, status: "archived" }, at("published"))).toBe("archived");
    expect(founderStatus(live, at("retired"))).toBe("discontinued");
    expect(founderStatus({ status: "draft", lifecycle: "concept", tags: ["private"] }, null)).toBe("draft");
    expect(founderStatus({ status: "draft", lifecycle: "concept" }, at("researching"))).toBe("draft");
    expect(founderStatus({ status: "draft", lifecycle: "concept" }, at("awaiting_quotation"))).toBe("supplier_sourcing");
    expect(founderStatus({ status: "draft", lifecycle: "concept" }, at("sample_received"))).toBe("sample_testing");
    expect(founderStatus({ status: "draft", lifecycle: "concept" }, at("ready_for_publication"))).toBe("ready_to_launch");
  });
  it("a live product kept private is not Published", () => {
    expect(founderStatus({ status: "active", lifecycle: "live", tags: ["private"] }, at("published"))).toBe("ready_to_launch");
  });
});

describe("supplier and cost figures", () => {
  it("stores pounds as whole pence, clears on empty, and rejects nonsense", () => {
    const a = parseCommercialPatch({ supplier: " Acme ", wholesalePounds: "12.50", landedPounds: "£6.1" });
    expect(a.ok && a.value).toEqual({ supplier: "Acme", wholesalePence: 1250, landedPence: 610 });
    if (!a.ok) throw new Error();
    const b = parseCommercialPatch({ landedPounds: "" }, a.value);
    expect(b.ok && b.value.landedPence).toBeUndefined();
    expect(parseCommercialPatch({ landedPounds: "abc" }).ok).toBe(false);
    expect(parseCommercialPatch({ landedPounds: -1 }).ok).toBe(false);
    expect(parseCommercialPatch({ supplier: "x".repeat(121) }).ok).toBe(false);
  });
  it("never invents a margin", () => {
    expect(margins(2499, {})).toEqual({ retail: null, wholesale: null });
    expect(margins(null, { landedPence: 500 })).toEqual({ retail: null, wholesale: null });
    expect(margins(2000, { landedPence: 1000, wholesalePence: 1500 })).toEqual({ retail: 50, wholesale: 33.3 });
  });
  it("reads only well-formed stored values", () => {
    expect(readCommercial({ commercial: { supplier: "A", landedPence: 1.5, wholesalePence: -2, junk: 1 } })).toEqual({ supplier: "A" });
    expect(readCommercial(null)).toEqual({});
  });
});

describe("dashboard privacy needs no redeploy", () => {
  it("a product tagged private is private; the code list still works", () => {
    expect(isPrivateProduct({ handle: "new-thing", tags: ["private"] })).toBe(true);
    expect(isPrivateProduct({ handle: "new-thing", tags: [] })).toBe(false);
    expect(isPrivateProduct("portable-pocket-prayer-mat")).toBe(true);
  });
});
