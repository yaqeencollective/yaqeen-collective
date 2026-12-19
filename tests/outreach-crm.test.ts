import { describe, expect, it } from "vitest";
import { FRAMEWORKS, classifyInbound, compareQuotes, composeDraft, costPer, landedUnitPence, pipeline, qualify, recommendPurchase, type Evidence, type Quote } from "@/lib/outreach/crm";
import { gate, type Ctx } from "@/lib/outreach/gate";

const ev = (signal: Evidence["signal"], o: Partial<Evidence> = {}): Evidence => ({ fact: `fact ${signal}`, sourceUrl: "https://acme.org/p", inferred: false, signal, ...o });
describe("qualification", () => {
  it("scores only sourced, non-inferred evidence", () => {
    expect(qualify([ev("audience", { inferred: true }), ev("gifting_occasion", { sourceUrl: "n/a" })]).score).toBe(0);
    const q = qualify([ev("audience"), ev("gifting_occasion"), ev("uk_based"), ev("contact_published")]);
    expect(q.score).toBe(70); expect(q.status).toBe("qualified"); expect(q.missing).toContain("buys_apparel");
  });
  it("counts each signal once and needs a published contact", () => {
    expect(qualify([ev("audience"), ev("audience"), ev("uk_based")]).score).toBe(35);
    expect(qualify([ev("audience"), ev("gifting_occasion"), ev("buys_apparel"), ev("uk_based")]).status).toBe("research_more");
  });
  it("disqualifies non-UK evidence", () => { expect(qualify([ev("audience"), ev("gifting_occasion")]).status).toBe("disqualified"); });
});
describe("draft composition", () => {
  const base = { contactName: "Yusuf", orgName: "Acme Masjid", senderName: "Founder", ownDomain: "yaqeencollective.com", optOutLine: "Reply STOP and we will not contact you again.", ask: "Would a short call next week suit you?", evidence: [ev("audience", { fact: "your masjid runs a weekend Qur'an class for 40 students" })] };
  it("refuses a prospecting draft with no sourced evidence", () => { expect(composeDraft({ ...base, framework: "prospecting", evidence: [ev("audience", { inferred: true })] }).error).toBeTruthy(); });
  it("produces a draft that passes the pre-send gate", () => {
    const d = composeDraft({ ...base, framework: "prospecting" });
    const ctx: Ctx = { ownDomains: ["yaqeencollective.com"], suppressed: new Set(), liveThreads: [], sentToday: 0, dailyLimit: 5, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set(["acme.org"]), killSwitch: false, unsubscribeLine: base.optOutLine };
    const r = gate({ lane: "sales", to: "imam@acme.org", subject: d.subject, body: d.body, recipientOrg: "Acme Masjid", orgDomain: "acme.org", addressStatus: "verified", claims: d.claims }, ctx);
    expect(r.blockers).toEqual([]);
  });
  it("supplier drafts ask for a sample first and carry no opt-out line", () => { const d = composeDraft({ ...base, framework: "supplier_enquiry", product: "Cotton shemagh", qty: 200, evidence: [] }); expect(d.body).toMatch(/sample/); expect(d.body).not.toMatch(/STOP/); });
});
describe("all nine framework families", () => {
  const base = { contactName: "Aisha", orgName: "Acme", senderName: "Founder", ownDomain: "yaqeencollective.com", optOutLine: "Reply STOP.", ask: "Would a short call suit you?", evidence: [ev("audience", { fact: "your academy teaches 60 students" })], product: "Kufi", qty: 100, targetPriceNote: "USD 5 at 100 units", lastOrderNote: "order YQ-1001" };
  it.each(FRAMEWORKS)("%s produces a clean, dash-free, banned-phrase-free draft", (f) => {
    const d = composeDraft({ ...base, framework: f });
    expect(d.error).toBeUndefined(); expect(d.body + d.subject).not.toMatch(/[\u2013\u2014]/);
    expect(d.body.split(/\s+/).length).toBeLessThan(150);
    if (!["supplier_enquiry", "sample_request", "supplier_negotiation"].includes(f)) expect(d.body).toContain("Reply STOP.");
  });
  it("refuses unsupported personalisation, empty negotiations and retention without an order", () => {
    expect(composeDraft({ ...base, framework: "masjid_partnership", evidence: [] }).error).toBeTruthy();
    expect(composeDraft({ ...base, framework: "supplier_negotiation", targetPriceNote: undefined }).error).toBeTruthy();
    expect(composeDraft({ ...base, framework: "customer_retention", lastOrderNote: undefined }).error).toBeTruthy();
  });
  it("strips long dashes from supplied text", () => { expect(composeDraft({ ...base, framework: "prospecting", ask: "Free next week \u2014 or the week after?" }).body).not.toMatch(/\u2014/); });
});
describe("reply detection", () => {
  it.each([
    [{ from: "MAILER-DAEMON@x.com", subject: "Undeliverable", body: "" }, "bounce"],
    [{ from: "a@b.org", subject: "Re: hi", body: "Please unsubscribe me" }, "opt_out"],
    [{ from: "a@b.org", subject: "Re", body: "Thanks but not interested." }, "decline"],
    [{ from: "a@b.org", subject: "Re", body: "Yes happy to have a call on Tuesday" }, "meeting_booked"],
    [{ from: "a@b.org", subject: "Re", body: "Tell me more about sizes" }, "reply"],
    [{ from: "a@b.org", subject: "Out of office", body: "back Monday", headers: { "Auto-Submitted": "auto-replied" } }, "ambiguous"],
  ] as const)("%j", (m, want) => { expect(classifyInbound(m as never)).toBe(want); });
});
describe("landed cost and purchase check", () => {
  const q: Quote = { supplier: "A", currency: "USD", unitMinor: 500, moq: 100, shippingMinor: 20_000, dutyBps: 800, otherMinor: 0, fxToGbp: 0.8, leadDays: 30, sampleApproved: true, source: "email 2027-01-02" };
  it("computes landed cost per unit from the quote only", () => {
    // goods 500*100*0.8=40000, shipping 16000, duty 8% of 56000=4480 => 60480/100
    const r = landedUnitPence(q, 100); expect(r.ok && r.pence).toBe(605);
  });
  it("rejects below MOQ and missing data, and excludes them from comparison", () => {
    expect(landedUnitPence(q, 50).ok).toBe(false);
    const c = compareQuotes([q, { ...q, supplier: "B", unitMinor: 400 }, { ...q, supplier: "C", moq: 500 }], 100);
    expect(c.ranked.map((r) => r.supplier)).toEqual(["B", "A"]); expect(c.excluded[0].supplier).toBe("C");
  });
  it("recommends only with an approved sample and margin above the floor", () => {
    expect(recommendPurchase({ qty: 100, landedPence: 605, sellPence: 2500, marginFloorPct: 50, sampleApproved: true }).recommend).toBe(true);
    expect(recommendPurchase({ qty: 100, landedPence: 1500, sellPence: 2500, marginFloorPct: 50, sampleApproved: true }).blockers.join()).toMatch(/floor/);
    expect(recommendPurchase({ qty: 100, landedPence: 605, sellPence: 2500, marginFloorPct: 50, sampleApproved: false }).recommend).toBe(false);
  });
});
describe("pipeline", () => {
  it("reports rates only from real counts and revenue only from won actuals", () => {
    const p = pipeline([{ stage: "prospect", valuePence: 100, actualRevenuePence: null }, { stage: "contacted", valuePence: 100, actualRevenuePence: null }, { stage: "replied", valuePence: 100, actualRevenuePence: null }, { stage: "won", valuePence: 5000, actualRevenuePence: 4800 }, { stage: "lost", valuePence: 100, actualRevenuePence: null }]);
    expect(p.wonRevenuePence).toBe(4800); expect(p.winRatePct).toBe(50); expect(pipeline([]).replyRatePct).toBeNull(); expect(costPer(100, 0)).toBeNull(); expect(costPer(100, 4)).toBe(25);
  });
});
