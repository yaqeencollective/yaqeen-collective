import { describe, expect, it } from "vitest";
import site from "../data/site.json";
import { isPrivateProduct, privateProductHandles } from "@/lib/launch-flags";

describe("private products (launch.privateProducts)", () => {
  it("the portable prayer mat is private until the founder removes it from the list", () => {
    expect(privateProductHandles()).toContain("portable-pocket-prayer-mat");
    expect(isPrivateProduct("portable-pocket-prayer-mat")).toBe(true);
  });
  it("other products stay public", () => {
    for (const h of ["al-mukallah-royal-black", "ar-rawdah", "white-saudi-thobe-ad-daffa", "masri-banded-kufi-white"]) expect(isPrivateProduct(h)).toBe(false);
  });
  it("is not opened by the future-features launch switch", () => {
    expect((site as { launch: { futureFeaturesPublic: boolean } }).launch.futureFeaturesPublic).toBe(false);
    expect(isPrivateProduct("portable-pocket-prayer-mat")).toBe(true);
  });
});
