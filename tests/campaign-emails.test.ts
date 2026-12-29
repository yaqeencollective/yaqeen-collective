import { describe, expect, it } from "vitest";
import { MARKETING, SERVICE_LIST, renderEmail, type TemplateKind } from "../src/lib/campaign-emails";
const kinds: TemplateKind[] = ["waitlist_confirmation", "welcome", "early_access_invitation", "preorder_launch", "launch", "back_in_stock", "ramadan", "retention", "review_request", "reactivation"];
const ctx = { firstName: "Amina", unsubscribeUrl: "https://x.test/u/abc", consent: true, link: "https://x.test/l", colour: "Charcoal grey", size: "M" };
describe("campaign emails", () => {
  it("every template renders with a subject, distinct preview text, branded html and a full plain-text alternative", () => {
    for (const k of kinds) {
      const r = renderEmail(k, ctx); expect(r.ok, k).toBe(true); if (!r.ok) continue;
      expect(r.subject.length).toBeGreaterThan(5); expect(r.preheader.toLowerCase()).not.toBe(r.subject.toLowerCase());
      expect(r.html).toContain("Yaqeen Collective"); expect(r.html).toMatch(/brand\/mark-email-(gold|dark)\.png/); expect(r.html).toContain('lang="en-GB"'); expect(r.html).toContain("color-scheme"); expect(r.html).toContain("#000000");
      expect(r.text).toContain("support@yaqeencollective.com"); expect(r.text).toContain("Privacy notice");
      expect(r.text + r.html, k).not.toMatch(/reply STOP/i);                                   // reply-based unsubscribe does not exist, so it is never offered
      expect(r.html, k).not.toMatch(/Assalamu alaykum there|dear customer/i);
    }
  });
  it("shows no price, discount or date unless a verified offer is passed in", () => {
    for (const k of kinds) { const r = renderEmail(k, ctx); if (r.ok) expect(r.text + r.html, k).not.toMatch(/£\d/); }
    const o = renderEmail("preorder_launch", { ...ctx, offer: { preorderPence: 4499, earlyAccessPence: 4999, standardPence: 5499, delivery: "Estimated delivery from 1 March 2027", sizes: ["S", "M"], colours: ["Black", "Grey", "Navy Blue"] } });
    expect(o.ok && o.text).toMatch(/£44\.99/); expect(o.ok && o.text).toMatch(/£49\.99/); expect(o.ok && o.text).toMatch(/£54\.99/); expect(o.ok && o.text).toMatch(/1 March 2027/);
  });
  it("never invents scarcity: a remaining count appears only when real and small", () => {
    expect(renderEmail("preorder_launch", { ...ctx, offer: { preorderPence: 4499 } }).ok && (renderEmail("preorder_launch", { ...ctx, offer: { preorderPence: 4499 } }) as { text: string }).text).not.toMatch(/Only \d+ remain/);
    expect((renderEmail("preorder_launch", { ...ctx, offer: { preorderPence: 4499, remaining: 4 } }) as { text: string }).text).toMatch(/Only 4 remain/);
    expect((renderEmail("preorder_launch", { ...ctx, offer: { preorderPence: 4499, remaining: 400 } }) as { text: string }).text).not.toMatch(/remain/);
  });
  it("marketing needs consent and an unsubscribe link; list service mail needs the link; the visible html never shows a raw url", () => {
    for (const k of MARKETING) { expect(renderEmail(k, { firstName: "A", unsubscribeUrl: "https://x/u", consent: false }).ok).toBe(false); expect(renderEmail(k, { firstName: "A", unsubscribeUrl: null, consent: true }).ok).toBe(false); }
    for (const k of SERVICE_LIST) expect(renderEmail(k, { firstName: "A", unsubscribeUrl: null }).ok).toBe(false);
    const r = renderEmail("waitlist_confirmation", { ...ctx, unsubscribeUrl: "https://yaqeencollective.com/winter-drop/unsubscribe/abcdef" }); expect(r.ok).toBe(true);
    if (r.ok) { const visible = r.html.replace(/<[^>]+>/g, " "); expect(visible).not.toContain("https://"); expect(visible).toContain("Unsubscribe from Winter Collection updates"); }
  });
  it("registration confirmation follows the approved copy and handles a missing name", () => {
    const r = renderEmail("waitlist_confirmation", { ...ctx, firstName: null }); expect(r.ok).toBe(true);
    if (r.ok) { expect(r.subject).toBe("You're on the list | The Winter Collection"); expect(r.text).toMatch(/^THE WINTER COLLECTION\nYou're on the list\./); expect(r.text).toMatch(/Assalamu alaykum,\n/); expect(r.text).toMatch(/Your selection\nGrey \/ M/); expect(r.text).not.toMatch(/introductory offer/); expect(r.text).toMatch(/does not reserve stock or require any payment/); expect(r.text).toMatch(/JazakAllahu khayran/); }
  });
  it("html is escaped and an empty override changes nothing", () => {
    const r = renderEmail("waitlist_confirmation", { ...ctx, firstName: "<b>x</b>" }); expect(r.ok && r.html).not.toContain("<b>x</b>");
    const base = renderEmail("welcome", ctx); const o = renderEmail("welcome", { ...ctx, override: {} }); expect(base.ok && o.ok && base.html === o.html).toBe(true);
  });
});

describe("registration email and the genuine offer", () => {
  it("states the early-access price only when a verified offer is passed in", () => {
    const base = { firstName: "A", colour: "Grey", size: "M", unsubscribeUrl: "https://x/u" };
    const none = renderEmail("waitlist_confirmation", base); const some = renderEmail("waitlist_confirmation", { ...base, offerVerified: true, offer: { earlyAccessPence: 4999 } });
    expect(none.ok && none.text).not.toMatch(/£/); expect(some.ok && some.text).toMatch(/Registered early-access price: £49\.99/);
    expect(some.ok && some.html).toContain("h-grey.jpg");             // personalised hero follows the colour
  });
});
