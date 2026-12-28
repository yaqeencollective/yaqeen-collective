import { describe, expect, it } from "vitest";
import { cleanOverride } from "../src/lib/email-overrides";
import { renderEmail } from "../src/lib/campaign-emails";
describe("email overrides", () => {
  it("accepts plain copy and safe links only", () => {
    expect(cleanOverride({ headline: "You're in.", ctaHref: "/winter-drop" }).ok).toBe(true);
    expect(cleanOverride({ ctaHref: "https://yaqeencollective.com/shop" }).ok).toBe(true);
    for (const bad of [{ ctaHref: "https://evil.example/x" }, { ctaHref: "javascript:alert(1)" }, { body: "<script>x</script>" }, { subject: "Same", preheader: "same" }, { heroSrc: "https://evil.example/a.jpg" }]) expect(cleanOverride(bad).ok, JSON.stringify(bad)).toBe(false);
  });
  it("edited copy is escaped, and the footer, privacy and unsubscribe links cannot be removed", () => {
    const r = renderEmail("waitlist_confirmation", { firstName: "A", unsubscribeUrl: "https://yaqeencollective.com/winter-drop/unsubscribe/abc", override: { body: "Line one <b>x</b>\nLine two", footerNote: "" } });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.html).not.toContain("<b>x</b>"); expect(r.html).toContain("Line two"); expect(r.html).toContain("Privacy notice"); expect(r.html).toContain("Unsubscribe from Winter Collection updates"); expect(r.text).toContain("support@yaqeencollective.com");
  });
  it("preview text that repeats the subject is refused at render", () => {
    expect(renderEmail("welcome", { firstName: "A", consent: true, unsubscribeUrl: "https://x/u", override: { subject: "Hello", preheader: "hello" } }).ok).toBe(false);
  });
});
