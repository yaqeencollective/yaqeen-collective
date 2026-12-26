import { describe, expect, it } from "vitest";
import { SEGMENTS, addPerson, productSegments, tally, type Person } from "../src/lib/segments";

describe("audience segments", () => {
  it("cover every segment the founder listed", () => {
    expect(SEGMENTS.map(([k]) => k)).toEqual(["djellaba", "shemagh_premium", "shemagh_lightweight", "kufi", "thobe", "prayer_mat", "ramadan_gifting", "eid_gifting", "gift_box", "travel", "kit", "previous", "repeat", "wholesale", "giveaway"]);
  });
  it("classifies products from facts; shemagh weight classes come from founder tags and are never guessed", () => {
    expect(productSegments({ handle: "heavyweight-moroccan-djellaba" })).toEqual(["djellaba"]);
    expect(productSegments({ handle: "an-nur-collection", type: "Shemagh", tags: ["lightweight"] })).toEqual(["shemagh_lightweight"]);
    expect(productSegments({ handle: "al-mukallah-royal-black", type: "Shemagh", tags: ["premium"] })).toEqual(["shemagh_premium"]);
    expect(productSegments({ handle: "al-bahiyyah", type: "Shemagh", tags: [] })).toEqual([]);
    expect(productSegments({ handle: "masri-banded-kufi-black" })).toEqual(["kufi"]);
    expect(productSegments({ handle: "white-saudi-thobe-ad-daffa", type: "Thobe" })).toEqual(["thobe"]);
    expect(productSegments({ handle: "portable-pocket-prayer-mat" }).sort()).toEqual(["prayer_mat", "travel"]);
  });
  it("one person per email across sources; marketable only with a permission", () => {
    const m = new Map<string, Person>();
    addPerson(m, "A@x.invalid", ["djellaba"], false); addPerson(m, "a@x.invalid", ["previous"], true); addPerson(m, "b@x.invalid", ["djellaba"], false); addPerson(m, "", ["kufi"], true);
    expect(m.size).toBe(2);
    const t = tally([...m.values()]);
    expect(t.djellaba).toEqual({ people: 2, marketable: 1 }); expect(t.previous).toEqual({ people: 1, marketable: 1 }); expect(t.kufi.people).toBe(0);
  });
});
