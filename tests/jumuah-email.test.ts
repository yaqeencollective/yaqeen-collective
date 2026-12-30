import { describe, expect, it } from "vitest";
import { dueJumuah, JUMUAH_EMAILS, renderJumuahEmail } from "@/lib/jumuah-email";
import { buildManifest } from "@/lib/content-queue";

describe("Friday Jumu'ah email", () => {
  it("is due from Wednesday noon UK until Friday, for that Friday only", () => {
    expect(dueJumuah(new Date("2026-12-30T10:00:00Z"))).toBeNull();                 // Wednesday morning: not yet
    expect(dueJumuah(new Date("2026-12-30T12:30:00Z"))?.date).toBe("2027-01-01");   // Wednesday afternoon
    expect(dueJumuah(new Date("2027-01-01T08:00:00Z"))?.date).toBe("2027-01-01");   // Friday
    expect(dueJumuah(new Date("2027-01-02T08:00:00Z"))).toBeNull();                 // Saturday
    expect(dueJumuah(new Date("2027-01-04T12:00:00Z"))).toBeNull();                 // Monday
  });
  it("every Friday entry really is a Friday, with a quoted source and no dashes", () => {
    for (const e of JUMUAH_EMAILS) {
      expect(new Date(e.date + "T12:00:00Z").getUTCDay()).toBe(5);
      expect(e.quote.ref.length).toBeGreaterThan(5);
      expect(JSON.stringify(e)).not.toMatch(/—|–/);
    }
  });
  it("personalises with the first name only, and always carries an unsubscribe link when given", () => {
    const e = JUMUAH_EMAILS[0];
    const a = renderJumuahEmail(e, { firstName: "Amina Khan", unsubscribeUrl: "https://example.test/u/abc" });
    expect(a.text).toContain("Assalamu alaykum Amina,"); expect(a.text).not.toContain("Amina Khan"); expect(a.html).toContain("https://example.test/u/abc");
    expect(renderJumuahEmail(e, { firstName: null, unsubscribeUrl: null }).text).toContain("Assalamu alaykum,");
  });
  it("appears in the content queue as drafts with verified sources", () => {
    const mails = buildManifest().filter((i) => i.platform === "email");
    expect(mails.length).toBe(JUMUAH_EMAILS.length); for (const m of mails) { expect(m.defaultStatus).toBe("draft"); expect(m.refs.every((r) => r.verified)).toBe(true); }
  });
});
