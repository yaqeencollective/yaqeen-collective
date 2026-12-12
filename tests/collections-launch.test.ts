import { describe, expect, it } from "vitest";
import { RANGES } from "@/lib/ranges";

describe("range wording while future features are closed", () => {
  it("never mentions products that have not launched", () => {
    for (const r of RANGES) expect(r.purpose).not.toMatch(/djellaba|winter|quran|ramadan|coming soon|abaya/i);
  });
});
