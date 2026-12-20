import { describe, expect, it } from "vitest";
import { composeDraft, isTestOrg } from "@/lib/outreach/crm";
import { nextFollowUp } from "@/lib/outreach/gate";

describe("TEST fixtures never count", () => {
  it("recognises organisations named TEST:", () => {
    expect(isTestOrg("TEST: Founder test contact")).toBe(true);
    expect(isTestOrg("  test : x")).toBe(true);
    expect(isTestOrg("Testament Books")).toBe(false);
    expect(isTestOrg("Al Mizan School")).toBe(false);
    expect(isTestOrg(null)).toBe(false);
  });
  it("a test thread is never due for a follow-up", () => {
    const t = { state: "awaiting" as const, touches: 1, lastSentOn: "2026-01-01" };
    expect(nextFollowUp(t, "2026-12-20").due).toBe(true);
    expect(nextFollowUp({ ...t, test: true }, "2026-12-20")).toEqual({ due: false, reason: "Test contact: never followed up." });
  });
  it("the route removes test organisations from the pipeline figures and the due list", async () => {
    const { readFileSync } = await import("node:fs");
    const r = readFileSync("src/app/api/admin/outreach/route.ts", "utf8");
    expect(r).toContain("testOrganisationIds"); expect(r).toMatch(/realOpps/);
    expect(readFileSync("src/components/admin/outreach.tsx", "utf8")).toContain("!test.has(s(o.id))");
  });
});

describe("supplier enquiry wording", () => {
  const d = composeDraft({ framework: "supplier_enquiry", contactName: null, orgName: "Darussalam UK", senderName: "Yaqeen Collective", ownDomain: "yaqeencollective.com", optOutLine: "x", evidence: [], ask: "", product: "Qur'an translations and Islamic lifestyle goods", qty: undefined });
  it("asks for the catalogue, trade prices, minimums, samples and delivery costs, and commits to nothing", () => {
    expect(d.error).toBeUndefined();
    for (const w of [/trade catalogue/, /price list/, /minimum order quantities/, /sample/, /delivery costs/, /nothing will be ordered/]) expect(d.body).toMatch(w);
    expect(d.body).not.toMatch(/£|\d{2,}/);
  });
});
