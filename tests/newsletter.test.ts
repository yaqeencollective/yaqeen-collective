import { describe, expect, it } from "vitest";
import { parseSubscribe, promptDue } from "@/lib/newsletter";
import { mayRecord } from "@/lib/crm/events";

describe("parseSubscribe", () => {
  it("accepts a valid email with consent and normalises it", () => {
    const r = parseSubscribe({ email: "  Ali@Example.COM ", consent: true, source: "landing" });
    expect(r).toEqual({ ok: true, input: { email: "ali@example.com", consent: true, source: "landing" } });
  });
  it("rejects bad emails, missing consent and honeypot hits", () => {
    expect(parseSubscribe({ email: "nope", consent: true }).ok).toBe(false);
    expect(parseSubscribe({ email: "a@b.co", consent: false }).ok).toBe(false);
    expect(parseSubscribe({ email: "a@b.co", consent: true, website: "http://spam" }).ok).toBe(false);
    expect(parseSubscribe(null).ok).toBe(false);
  });
  it("falls back to a known source", () => {
    const r = parseSubscribe({ email: "a@b.co", consent: true, source: "<script>" });
    expect(r.ok && r.input.source).toBe("footer");
  });
});

describe("promptDue", () => {
  it("shows when never shown, respects the cooldown", () => {
    const now = Date.now();
    expect(promptDue(null, now, 30)).toBe(true);
    expect(promptDue(now - 5 * 86_400_000, now, 30)).toBe(false);
    expect(promptDue(now - 31 * 86_400_000, now, 30)).toBe(true);
  });
});

describe("consent gating", () => {
  it("never records anonymous behaviour without analytics consent", () => {
    expect(mayRecord({ type: "first_visit", anonId: "x" }, { analytics: false, marketing: false })).toBe(false);
    expect(mayRecord({ type: "product_viewed", handle: "h" }, { analytics: false, marketing: false })).toBe(false);
    expect(mayRecord({ type: "product_viewed", handle: "h" }, { analytics: true, marketing: false })).toBe(true);
  });
  it("records the signup and transactional events", () => {
    expect(mayRecord({ type: "newsletter_signup", email: "a@b.co", source: "footer" }, { analytics: false, marketing: false })).toBe(true);
    expect(mayRecord({ type: "purchase_completed", email: "a@b.co", orderId: "1", value: 10, items: 1, firstOrder: true }, { analytics: false, marketing: false })).toBe(true);
  });
});
