import { describe, expect, it } from "vitest";
import { normalizeSections } from "@/lib/content/sections";
import local from "../data/content.json";

describe("normalizeSections", () => {
  it("keeps every default homepage section", () => {
    const out = normalizeSections(local.config.sections);
    expect(out).toHaveLength(local.config.sections.filter((s: { enabled?: boolean }) => s.enabled !== false).length);
    expect(out[0].type).toBe("hero");
  });
  it("drops unknown types, disabled sections and entries missing required fields", () => {
    const out = normalizeSections([
      { type: "carousel", heading: "x" },
      { type: "hero", heading: "Hi", enabled: false },
      { type: "hero" },
      { type: "products", heading: "P" }, // no collection
      { type: "collections" }, // no items
      "nonsense",
      null,
      { type: "statement", text: "ok" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: "statement", id: "statement-7" });
  });
  it("returns [] for non-arrays", () => {
    expect(normalizeSections(undefined)).toEqual([]);
    expect(normalizeSections({})).toEqual([]);
  });
});
