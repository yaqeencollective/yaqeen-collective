import { describe, expect, it } from "vitest";
import { entryOf, publish, restore, saveDraft } from "../src/lib/email-store";
describe("email versions", () => {
  it("reads the older flat shape as published", () => { expect(entryOf({ welcome: { headline: "Hi" } }, "welcome")).toEqual({ published: { headline: "Hi" }, draft: null, history: [] }); expect(entryOf(null, "x").published).toEqual({}); });
  it("a draft never changes what customers get; publishing archives the previous version; restore swaps back", () => {
    let e = entryOf({}, "k"); e = publish(e, { headline: "One" }, "t1"); e = saveDraft(e, { headline: "Draft" }); expect(e.published).toEqual({ headline: "One" });
    e = publish(e, { headline: "Two" }, "t2"); expect(e.published.headline).toBe("Two"); expect(e.draft).toBeNull(); expect(e.history[0].override.headline).toBe("One");
    const r = restore(e, 0, "t3")!; expect(r.published.headline).toBe("One"); expect(r.history[0].override.headline).toBe("Two"); expect(restore(e, 5, "t")).toBeNull();
  });
  it("keeps at most ten earlier versions", () => { let e = entryOf({}, "k"); for (let i = 0; i < 15; i++) e = publish(e, { headline: String(i) }, `t${i}`); expect(e.history).toHaveLength(10); });
});
