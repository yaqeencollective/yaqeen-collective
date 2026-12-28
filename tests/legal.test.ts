import { describe, expect, it } from "vitest";
import legal from "../data/legal.json";
import { fillEntity, legalApproved, legalPage, missingEntity, REQUIRED_ENTITY, unresolvedPlaceholders } from "../src/lib/legal";

const full = { legalName: "Test Ltd", address: "1 Test Street, London", dataContact: "support@yaqeencollective.com", orderRetention: "6 years", messageRetention: "12 months", lastUpdated: "1 January 2027" };
const asApproved = (entity: Record<string, string>) => ({ approved: true, entity, pages: legal.pages as never });

describe("legal pages: draft until approved", () => {
  it("privacy and cookies are approved and public; terms, returns and shipping stay hidden until a correspondence address exists", () => {
    expect(legal.approved).toBe(true);
    expect(legalApproved()).toBe(true);
    for (const s of ["privacy", "cookies"]) expect(legalPage(s)).not.toBeNull();
    for (const s of ["terms", "returns", "shipping"]) expect(legalPage(s)).toBeNull();
  });
  it("stays hidden when approved but details are missing", () => {
    expect(legalPage("privacy", asApproved({ ...full, dataContact: "" }))).toBeNull();
    expect(legalPage("terms", asApproved({ ...full, address: "" }))).toBeNull();      // terms of sale still need a geographical address
    expect(missingEntity({ ...full, legalName: " " })).toEqual(["legalName"]);
  });
  it("renders with no unresolved placeholder once approved and complete", () => {
    for (const s of ["privacy", "terms", "cookies", "returns", "shipping"]) {
      const p = legalPage(s, asApproved(full))!;
      expect(p.sections.length).toBeGreaterThan(0);
      expect(unresolvedPlaceholders(p)).toEqual([]);
    }
    expect(REQUIRED_ENTITY.length).toBe(6);
  });
  it("fills only known keys", () => { expect(fillEntity("a [[x]] b [[y]]", { x: "1" })).toBe("a 1 b [[y]]"); });
});

describe("legal text content rules", () => {
  const all = JSON.stringify(legal.pages);
  it("has no em dashes, no VAT wording and names the real processors", () => {
    expect(all).not.toMatch(/—/);
    expect(all).not.toMatch(/\bVAT\b/i);
    for (const n of ["Stripe", "Supabase", "Vercel", "Resend"]) expect(all).toContain(n);
    expect(all).not.toMatch(/Shopify/);
  });
  it("fixes the three UK-law conflicts found in the old returns text", () => {
    const r = JSON.stringify(legal.pages.returns);
    expect(r).not.toMatch(/non-refundable|final sale|5.10 business days|unused and unworn/i);
    expect(r).toMatch(/standard delivery charge/);
    expect(r).toMatch(/within 14 days of receiving your return/);
  });
  it("never writes a literal delivery price or threshold (tokens only)", () => { expect(JSON.stringify(legal.pages.shipping)).not.toMatch(/£\d/); });
  it("shipping and terms keep the 30-day delivery wording and the UK-only scope", () => {
    expect(JSON.stringify(legal.pages.shipping)).toMatch(/30 days/);
    expect(JSON.stringify(legal.pages.terms)).toMatch(/United Kingdom/);
  });
});

import { REQUIRED_FOR_PRIVACY } from "../src/lib/legal";
describe("privacy notice without a postal address", () => {
  it("is not blocked by a missing address, but the privacy page never shows an unresolved placeholder", async () => {
    const data = (await import("../data/legal.json")).default as unknown as { entity: Record<string, string>; pages: { privacy: { sections: { p: string[] }[] } } };
    expect(missingEntity(data.entity, REQUIRED_FOR_PRIVACY)).toEqual([]);
    const text = JSON.stringify(data.pages.privacy);
    expect(text).not.toMatch(/\[\[address\]\]/); expect(text).not.toMatch(/registered sole trader|company number|limited company\b(?!\))/i);
    expect(data.entity.legalName).toBe("Valerio Morucci, trading as Yaqeen Collective"); expect(text).not.toMatch(/not a registered company/); expect(text).toMatch(/Cookies and storage/); expect(text).toMatch(/5 years after the 31 January/);
  });
});
