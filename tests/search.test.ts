import { describe, expect, it } from "vitest";
import { searchProducts, type SearchEntry } from "@/lib/search";

const e = (handle: string, title: string, type: string, extra: Partial<SearchEntry> = {}): SearchEntry => ({
  handle, title, type, tags: [], price: "£10.00", available: true, ...extra,
});
const items = [
  e("al-bahiyyah", "Al-Bahiyyah", "Shemagh", { subtitle: "Grey shemagh", summary: "A lightweight scarf in soft grey." }),
  e("masri-black", "Masri Banded Kufi", "Kufi", { subtitle: "Black", tags: ["prayer cap"] }),
  e("thobe", "Collared Saudi Thobe", "Thobe", { summary: "Classic Saudi fit." }),
  e("mat", "Portable Pocket Prayer Mat", "Prayer Mat"),
];

describe("searchProducts", () => {
  it("returns nothing for an empty or whitespace query", () => {
    expect(searchProducts(items, "")).toEqual([]);
    expect(searchProducts(items, "   ")).toEqual([]);
  });
  it("matches on title, type, subtitle and plural forms", () => {
    expect(searchProducts(items, "thobe")[0].handle).toBe("thobe");
    expect(searchProducts(items, "shemaghs")[0].handle).toBe("al-bahiyyah");
    expect(searchProducts(items, "kufi black")[0].handle).toBe("masri-black");
  });
  it("is accent- and punctuation-insensitive and matches prefixes", () => {
    expect(searchProducts(items, "bahiy")[0].handle).toBe("al-bahiyyah");
    expect(searchProducts(items, "AL BAHIYYAH")[0].handle).toBe("al-bahiyyah");
  });
  it("requires every word to match", () => {
    expect(searchProducts(items, "thobe purple")).toEqual([]);
  });
  it("ranks title matches above summary matches", () => {
    const r = searchProducts(items, "grey");
    expect(r.map((x) => x.handle)).toEqual(["al-bahiyyah"]);
    const r2 = searchProducts([e("a", "Soft scarf", "Scarf", { summary: "prayer" }), e("b", "Prayer Mat", "Mat")], "prayer");
    expect(r2[0].handle).toBe("b");
  });
});
