import { describe, expect, it } from "vitest";
import { linkState, parseLead, parseLinkCreate, type Link } from "@/lib/outreach/landing";
import { effectOf, planSync } from "@/lib/outreach/sync";
import type { GmailMessage } from "@/lib/outreach/gmail";

const TOKEN = "A".repeat(32);
const link = (o: Partial<Link> = {}): Link => ({ status: "active", expires_at: "2099-01-01T00:00:00Z", kind: "wholesale", gift_handle: null, gift_max_qty: 0, qty_options: [], featured_handles: [], ...o });
describe("landing links", () => {
  it("states: ok, expired, revoked, invalid", () => { expect(linkState(link())).toBe("ok"); expect(linkState(link({ expires_at: "2020-01-01T00:00:00Z" }))).toBe("expired"); expect(linkState(link({ status: "revoked" }))).toBe("revoked"); expect(linkState(null)).toBe("invalid"); });
  const base = { token: TOKEN, kind: "quote_request", quantity: 200, name: "Aisha", email: "A@B.org", message: "Eid gifts" };
  it("accepts a quote request and lower-cases the email", () => { const r = parseLead(base, link(), "2026-12-19"); expect(r.ok && r.value.email).toBe("a@b.org"); });
  it("needs a quantity for a quote, a valid email and name, and a future date", () => {
    expect(parseLead({ ...base, quantity: undefined }, link()).ok).toBe(false); expect(parseLead({ ...base, email: "nope" }, link()).ok).toBe(false); expect(parseLead({ ...base, name: "" }, link()).ok).toBe(false);
    expect(parseLead({ ...base, neededBy: "2020-01-01" }, link(), "2026-12-19").ok).toBe(false); expect(parseLead({ ...base, quantity: 0 }, link()).ok).toBe(false); expect(parseLead({ ...base, token: "short" }, link()).ok).toBe(false);
  });
  it("a gift claim is refused unless the link carries an approved gift, and never above its quantity", () => {
    const addr = { name: "A", line1: "1 Road", city: "Leeds", postcode: "LS1 1AA", country: "GB" };
    const g = { token: TOKEN, kind: "gift_claim", name: "Aisha", email: "a@b.org", address: addr };
    expect(parseLead(g, link()).ok).toBe(false);
    expect(parseLead(g, link({ gift_handle: "al-sitr", gift_max_qty: 1 })).ok).toBe(true);
    expect(parseLead({ ...g, quantity: 3 }, link({ gift_handle: "al-sitr", gift_max_qty: 1 })).ok).toBe(false);
    expect(parseLead({ ...g, address: { ...addr, line1: "" } }, link({ gift_handle: "al-sitr", gift_max_qty: 1 })).ok).toBe(false);
  });
  it("link creation: a gift needs both product and quantity; expiry is bounded", () => {
    expect(parseLinkCreate({ kind: "wholesale", headline: "A private quote for Acme", days: 14 }).ok).toBe(true);
    expect(parseLinkCreate({ kind: "creator_gift", headline: "A piece to try", giftHandle: "al-sitr" }).ok).toBe(false);
    expect(parseLinkCreate({ kind: "creator_gift", headline: "A piece to try", giftHandle: "al-sitr", giftMaxQty: 1 }).ok).toBe(true);
    expect(parseLinkCreate({ kind: "wholesale", headline: "A private quote", days: 400 }).ok).toBe(false);
  });
});
describe("reply sync", () => {
  const msg = (o: Partial<GmailMessage>): GmailMessage => ({ id: "m1", threadId: "t1", from: "Aisha <a@acme.org>", to: "support@yaqeencollective.com", subject: "Re: gifting", body: "Tell me more", date: "Mon, 21 Dec 2026 10:00:00 +0000", headers: {}, ...o });
  const contacts = [{ email: "a@acme.org", organisationId: "o1" }];
  it("records only CRM contacts' mail and ignores everything else in the mailbox", () => {
    const r = planSync([msg({}), msg({ id: "m2", from: "stranger@x.com" }), msg({ id: "m3", from: "boss@employer.com" })], contacts, new Set());
    expect(r.plans.map((p) => p.gmailMessageId)).toEqual(["m1"]); expect(r.ignored).toBe(2);
  });
  it("classifies replies, opt-outs, declines; links the thread; skips already-synced messages", () => {
    const r = planSync([msg({ id: "a", body: "Please unsubscribe me" }), msg({ id: "b", body: "Not interested, thanks" }), msg({ id: "c" }), msg({ id: "d" })], contacts, new Set(["d"]));
    expect(r.plans.map((p) => p.kind)).toEqual(["opt_out", "decline", "reply"]); expect(r.plans[0].threadId).toBe("t1");
  });
  it("detects a bounce from the mail daemon that names a contact", () => {
    const r = planSync([msg({ id: "b1", from: "MAILER-DAEMON@google.com", subject: "Delivery Status Notification", body: "Address not found: a@acme.org" })], contacts, new Set());
    expect(r.plans[0]).toMatchObject({ kind: "bounce", organisationId: "o1" });
  });
  it("our own outgoing mail is logged as outbound, with no event", () => {
    const r = planSync([msg({ id: "o", from: "support@yaqeencollective.com", to: "a@acme.org" })], contacts, new Set()); expect(r.plans[0]).toMatchObject({ direction: "outbound", event: null, kind: "message" });
  });
  it("an out-of-office is flagged for review, not treated as a reply or decline", () => {
    const r = planSync([msg({ id: "x", body: "Back Monday", headers: { "Auto-Submitted": "auto-replied" } })], contacts, new Set()); expect(r.needsReview).toEqual(["x"]);
  });
  it("effects stop contact immediately", () => {
    expect(effectOf("opt_out")).toEqual({ suppress: "opt_out", orgStatus: "suppressed" }); expect(effectOf("bounce").suppress).toBe("bounce"); expect(effectOf("complaint").suppress).toBe("complaint");
    expect(effectOf("reply").orgStatus).toBe("replied"); expect(effectOf(null)).toEqual({ suppress: null, orgStatus: null });
  });
});

import { LANDING_COPY } from "@/lib/outreach/landing-copy";
import { KINDS } from "@/lib/outreach/landing";
describe("landing copy", () => {
  it.each(KINDS)("%s has complete, claim-free copy: no prices, numbers, stock, delivery, long dashes or exclamation marks", (k) => {
    const c = LANDING_COPY[k]; const all = [c.lead, c.cta, c.note, ...c.steps.flat()].join(" ");
    expect(c.steps).toHaveLength(3); expect(all).not.toMatch(/[£$€]|\d|\bfree\b|\bdiscount|\bdeliver|\bstock\b|[\u2013\u2014!]/i);
  });
});
