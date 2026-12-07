import { describe, expect, it } from "vitest";
import { barPercent, filterReviews, ratingForStructuredData, statsOf } from "../src/lib/review-stats";
import { emailHash, hashToken, linkState, newReviewToken, sameHash, validTokenShape } from "../src/lib/review-links";
import { nextAction, planRequest, suppression, type OrderFacts, type Settings } from "../src/lib/review-schedule";
import { displayName, screenReview } from "../src/lib/review-moderation";
import { suggestProducts } from "../src/lib/review-match";
import { GOOGLE_INVITE_RULES, googleLinks, validPlaceId } from "../src/lib/google-reviews";

describe("rating maths", () => {
  it("averages to one decimal, counts a distribution and ignores malformed ratings", () => {
    const s = statsOf([{ rating: 5 }, { rating: 5 }, { rating: 4 }, { rating: 1 }, { rating: 9 }, { rating: 2.5 }]);
    expect(s).toMatchObject({ count: 4, average: 3.8, distribution: { 5: 2, 4: 1, 1: 1, 2: 0 } });
    expect(barPercent(s, 5)).toBe(50);
  });
  it("shows no average when there are no reviews", () => { expect(statsOf([])).toMatchObject({ count: 0, average: null }); expect(ratingForStructuredData([])).toBeNull(); });
  it("keeps critical reviews in the numbers", () => { expect(statsOf([{ rating: 5 }, { rating: 1 }]).average).toBe(3); });
  it("filters by product, rating, verified and photos, newest first", () => {
    const r = [
      { rating: 5, product: "a", verified: true, photos: [], date: "2026-01-01" }, { rating: 4, product: "a", verified: false, photos: ["x"], date: "2026-03-01" }, { rating: 5, product: "b", verified: false, photos: [], date: "2026-02-01" },
    ];
    expect(filterReviews(r, { product: "a" }).map((x) => x.date)).toEqual(["2026-03-01", "2026-01-01"]);
    expect(filterReviews(r, { rating: 5, verifiedOnly: true })).toHaveLength(1);
    expect(filterReviews(r, { withPhotos: true })).toHaveLength(1);
  });
});

describe("review links", () => {
  it("makes unguessable tokens and stores only their hash", () => {
    const a = newReviewToken(), b = newReviewToken();
    expect(validTokenShape(a.token)).toBe(true); expect(a.token).not.toBe(b.token);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/); expect(sameHash(a.hash, hashToken(a.token))).toBe(true); expect(sameHash(a.hash, b.hash)).toBe(false);
    for (const bad of ["", "short", "x".repeat(40), "has space has space has space 1234", null, 5]) expect(validTokenShape(bad)).toBe(false);
  });
  it("classifies a link as ok, expired, used, suppressed or unknown", () => {
    const now = new Date("2027-01-10T00:00:00Z");
    expect(linkState({ status: "sent", expires_at: "2027-02-01T00:00:00Z" }, now)).toBe("ok");
    expect(linkState({ status: "sent", expires_at: "2027-01-01T00:00:00Z" }, now)).toBe("expired");
    expect(linkState({ status: "submitted", expires_at: "2027-02-01T00:00:00Z" }, now)).toBe("used");
    expect(linkState({ status: "suppressed", expires_at: "2027-02-01T00:00:00Z" }, now)).toBe("suppressed");
    expect(linkState(null, now)).toBe("unknown");
  });
  it("hashes opt-out emails case-insensitively", () => { expect(emailHash(" A@B.com ")).toBe(emailHash("a@b.com")); });
});

const S: Settings = { requests_enabled: true, request_delay_days: 3, reminder_delay_days: 7, estimated_delivery_days: null, link_valid_days: 60 };
const O: OrderFacts = { payment_status: "paid", fulfilment_status: "delivered", delivered_at: "2027-01-10T12:00:00Z", shipped_at: "2027-01-08T12:00:00Z", created_at: "2027-01-05T12:00:00Z", refunded_pence: 0, total_pence: 5000, email: "x@example.invalid" };
describe("review request scheduling", () => {
  it("asks three days after CONFIRMED delivery, reminds seven days later, once", () => {
    const p = planRequest(O, S, false);
    expect(p).toMatchObject({ ok: true, basis: "confirmed" });
    if (p.ok) { expect(p.sendAfter.toISOString()).toBe("2027-01-13T12:00:00.000Z"); expect(p.reminderAfter.toISOString()).toBe("2027-01-20T12:00:00.000Z"); }
  });
  it("never schedules without confirmed delivery unless an estimate is configured, and then labels it estimated", () => {
    const shipped = { ...O, fulfilment_status: "shipped", delivered_at: null };
    expect(planRequest(shipped, S, false)).toMatchObject({ ok: false });
    expect(planRequest({ ...O, fulfilment_status: "unfulfilled", delivered_at: null, shipped_at: null }, { ...S, estimated_delivery_days: 4 }, false)).toMatchObject({ ok: false });
    const p = planRequest(shipped, { ...S, estimated_delivery_days: 4 }, false);
    expect(p).toMatchObject({ ok: true, basis: "estimated" });
    if (p.ok) expect(p.sendAfter.toISOString()).toBe("2027-01-15T12:00:00.000Z");
  });
  it("suppresses cancelled, refunded, unpaid, opted-out, no-email and flagged orders", () => {
    expect(suppression({ ...O, fulfilment_status: "cancelled" }, false)).toMatch(/cancelled/);
    expect(suppression({ ...O, refunded_pence: 5000 }, false)).toMatch(/refunded/);
    expect(suppression({ ...O, payment_status: "pending" }, false)).toMatch(/pending/);
    expect(suppression(O, true)).toMatch(/opted out/);
    expect(suppression({ ...O, email: null }, false)).toMatch(/email/);
    expect(suppression({ ...O, needs_review: true }, false)).toMatch(/attention/);
    expect(suppression(O, false)).toBeNull();
  });
  it("drives send, one reminder, expiry and suppression, and does nothing while disabled", () => {
    const base = { status: "scheduled", send_after: "2027-01-13T12:00:00Z", reminder_after: "2027-01-20T12:00:00Z", sent_at: null, reminder_sent_at: null, expires_at: "2027-03-14T12:00:00Z" };
    const t = (iso: string) => new Date(iso);
    expect(nextAction(base, S, t("2027-01-12T00:00:00Z"), null)).toBe("wait");
    expect(nextAction(base, S, t("2027-01-13T13:00:00Z"), null)).toBe("send");
    expect(nextAction(base, { ...S, requests_enabled: false }, t("2027-01-13T13:00:00Z"), null)).toBe("wait");
    expect(nextAction(base, S, t("2027-01-13T13:00:00Z"), "Order cancelled")).toBe("suppress");
    const sent = { ...base, status: "sent", sent_at: "2027-01-13T13:00:00Z" };
    expect(nextAction(sent, S, t("2027-01-19T00:00:00Z"), null)).toBe("wait");
    expect(nextAction(sent, S, t("2027-01-21T00:00:00Z"), null)).toBe("remind");
    expect(nextAction({ ...sent, reminder_sent_at: "2027-01-21T00:00:00Z" }, S, t("2027-01-25T00:00:00Z"), null)).toBe("wait");
    expect(nextAction({ ...sent, status: "submitted" }, S, t("2027-01-21T00:00:00Z"), null)).toBe("wait");
    expect(nextAction(sent, S, t("2027-04-01T00:00:00Z"), null)).toBe("expire");
  });
});

describe("moderation", () => {
  it("flags private details and spam but never criticism", () => {
    expect(screenReview("Call me on 07123 456789 or mail a.b@example.com").reasons.length).toBeGreaterThanOrEqual(2);
    expect(screenReview("Delivered to SW1A 1AA").flagged).toBe(true);
    expect(screenReview("Visit www.cheap-thobes.example now").flagged).toBe(true);
    expect(screenReview("Terrible stitching, very disappointed, one star.").flagged).toBe(false);
  });
  it("builds display names from the customer's choice", () => {
    expect(displayName("Amina Khan", "first_initial")).toBe("Amina K.");
    expect(displayName("Amina Khan", "first_name")).toBe("Amina");
    expect(displayName("Amina Khan", "anonymous")).toBe("Anonymous");
    expect(displayName("Amina", "first_initial")).toBe("Amina");
  });
});

describe("product suggestions (proposals only)", () => {
  const P = [{ handle: "al-mukallah-royal-black", title: "Al-Mukallah Edition" }, { handle: "black-saudi-thobe-ad-daffa", title: "Black Saudi Thobe Ad-Daffa" }, { handle: "masri-banded-kufi", title: "Masri Banded Kufi" }];
  it("suggests on distinctive names and not on generic words", () => {
    expect(suggestProducts("Love my Mukallah shemagh", P).map((x) => x.handle)).toEqual(["al-mukallah-royal-black"]);
    expect(suggestProducts("The Masri banded kufi fits well", P).map((x) => x.handle)).toEqual(["masri-banded-kufi"]);
    expect(suggestProducts("Great thobe, great shemagh, fast delivery", P)).toEqual([]);
  });
});

describe("Google links and rules", () => {
  it("builds official links only from a valid Place ID", () => {
    expect(googleLinks(null)).toBeNull(); expect(googleLinks("bad id!")).toBeNull();
    expect(googleLinks("ChIJN1t_tDeuEmsRUsoyG83frY4")?.write).toBe("https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4");
    expect(validPlaceId("ChIJN1t_tDeuEmsRUsoyG83frY4")).toBe(true);
  });
  it("never gates or incentivises Google invitations", () => { expect(GOOGLE_INVITE_RULES).toEqual({ everyCustomerIsInvited: true, incentivesOffered: false, filteredBySatisfaction: false }); });
});
