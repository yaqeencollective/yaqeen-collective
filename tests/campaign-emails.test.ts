import { describe, expect, it } from "vitest";
import { MARKETING, renderEmail, type TemplateKind } from "../src/lib/campaign-emails";
const kinds: TemplateKind[] = ["waitlist_confirmation", "early_access_invitation", "launch", "back_in_stock", "ramadan", "retention", "review_request", "reactivation"];
describe("campaign emails", () => {
  it("every template renders, carries the opt-out line and never contains a price", () => {
    for (const k of kinds) { const r = renderEmail(k, { firstName: "Amina", unsubscribeUrl: "https://x.test/u/abc", consent: true, link: "https://x.test/l" }); expect(r.ok, k).toBe(true); if (r.ok) { expect(r.text).toContain("reply STOP"); expect(r.text).toContain("https://x.test/u/abc"); expect(r.text + r.subject).not.toMatch(/£\s?\d/); } }
  });
  it("marketing mail refuses to render without consent or without an unsubscribe link", () => {
    for (const k of MARKETING) { expect(renderEmail(k, { firstName: "A", unsubscribeUrl: "https://x/u", consent: false }).ok).toBe(false); expect(renderEmail(k, { firstName: "A", unsubscribeUrl: null, consent: true }).ok).toBe(false); }
  });
  it("service mail to someone who joined needs no marketing consent, and html is escaped", () => {
    expect(renderEmail("waitlist_confirmation", { firstName: "A", unsubscribeUrl: null }).ok).toBe(true);
    const r = renderEmail("waitlist_confirmation", { firstName: "<b>x</b>", unsubscribeUrl: null }); expect(r.ok && r.html).not.toContain("<b>x</b>");
  });
});
