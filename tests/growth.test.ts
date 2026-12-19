import { resolveDeep } from "@/lib/settings";
import { describe, expect, it } from "vitest";
import { checkIncentive, incentiveActive, makeCode } from "@/lib/incentive";
import { parseEnquiry } from "@/lib/enquiry";
import { hashToken, inviteState, newToken, parseClaim, TOKEN_RE } from "@/lib/gift";
import { parseCsv, reviewsFromJudgeMeCsv, summarise } from "@/lib/reviews";

describe("incentive gate", () => {
  const base = { percent: 10, avgOrderGBP: 30, cogsPct: 45, shippingCostGBP: 2.5, minMarginPct: 15 };
  it("passes when margin after discount clears the floor", () => {
    const r = checkIncentive(base);
    expect(r.ok).toBe(true);
    expect(r.marginPct).toBeGreaterThan(15);
  });
  it("fails (with a reason) when the discount erodes margin", () => {
    const r = checkIncentive({ ...base, cogsPct: 70 });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/below/);
  });
  it("refuses to evaluate without real inputs", () => {
    expect(checkIncentive({ ...base, cogsPct: 0 }).ok).toBe(false);
    expect(checkIncentive({ ...base, percent: 80 }).ok).toBe(false);
  });
  it("is active only when enabled AND approved", () => {
    expect(incentiveActive({ enabled: true, approved: false, percent: 10, label: "" })).toBe(false);
    expect(incentiveActive({ enabled: false, approved: true, percent: 10, label: "" })).toBe(false);
    expect(incentiveActive({ enabled: true, approved: true, percent: 10, label: "" })).toBe(true);
  });
  it("makes unambiguous unique-looking codes", () => {
    const c = makeCode("YAQEEN");
    expect(c).toMatch(/^YAQEEN-[A-HJ-NP-Z2-9]{6}$/);
    expect(makeCode()).not.toBe(makeCode());
  });
});

describe("parseEnquiry", () => {
  const ok = { name: "Amina", organisation: "Brum Masjid", email: "a@masjid.org", audience: "Masjid", products: ["Kufis"], quantity: "50–99", neededBy: "2099-03-01", notes: "Eid gifts" };
  it("accepts a complete enquiry and never implies marketing consent", () => {
    const r = parseEnquiry(ok);
    expect(r.ok && r.value.marketingOptIn).toBe(false);
  });
  it("rejects missing fields, bad email, past dates and honeypot", () => {
    expect(parseEnquiry({ ...ok, organisation: "" }).ok).toBe(false);
    expect(parseEnquiry({ ...ok, email: "x" }).ok).toBe(false);
    expect(parseEnquiry({ ...ok, products: [] }).ok).toBe(false);
    expect(parseEnquiry({ ...ok, neededBy: "2001-01-01" }).ok).toBe(false);
    expect(parseEnquiry({ ...ok, website: "spam" }).ok).toBe(false);
  });
});

describe("creator gift tokens", () => {
  it("generates url-safe tokens and hashes deterministically", async () => {
    const t = newToken();
    expect(TOKEN_RE.test(t)).toBe(true);
    expect(await hashToken(t)).toBe(await hashToken(t));
    expect(await hashToken(t)).toHaveLength(64);
    expect(newToken()).not.toBe(t);
  });
  it("classifies invite state", () => {
    const now = Date.now();
    expect(inviteState(null)).toBe("invalid");
    expect(inviteState({ status: "issued", expires_at: new Date(now + 1e6).toISOString() })).toBe("ok");
    expect(inviteState({ status: "issued", expires_at: new Date(now - 1e6).toISOString() })).toBe("expired");
    expect(inviteState({ status: "claimed", expires_at: null })).toBe("claimed");
    expect(inviteState({ status: "void", expires_at: null })).toBe("void");
  });
  it("validates a claim", () => {
    const tok = newToken();
    const good = { token: tok, handle: "h", variantId: "v", address: { name: "A", line1: "1 Rd", city: "Leeds", postcode: "ls1 1aa", country: "gb" } };
    const r = parseClaim(good);
    expect(r.ok && r.value.address.postcode).toBe("LS1 1AA");
    expect(parseClaim({ ...good, token: "short" }).ok).toBe(false);
    expect(parseClaim({ ...good, address: { ...good.address, city: "" } }).ok).toBe(false);
    expect(parseClaim({ ...good, address: { ...good.address, country: "ZZ" } }).ok).toBe(false);
  });
});

describe("Judge.me import", () => {
  const csv = 'title,body,rating,review_date,reviewer_name,curated,picture_urls,product_handle\n"Great","Lovely, soft ""shemagh""",5,2026-02-01,Ali Khan,ok,https://x/y.jpg,al-qafsah\n"","spam",5,2026-02-02,Bot,spam,,\n"Ok","Fine",3,2026-02-03,Sam,ok,,\n';
  it("parses quoted CSV", () => {
    expect(parseCsv('a,b\n"x,1","y ""q"""\n')).toEqual([["a", "b"], ["x,1", 'y "q"']]);
  });
  it("keeps real reviews (including 3★), drops spam, shortens names", () => {
    const r = reviewsFromJudgeMeCsv(csv);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ name: "Ali K.", rating: 5, body: 'Lovely, soft "shemagh"', photos: ["https://x/y.jpg"] });
    expect(r[1].rating).toBe(3);
  });
  it("falls back to the aggregate when no reviews are imported", () => {
    expect(summarise([], { average: 4.97, count: 32 })).toEqual({ average: 4.97, count: 32, fromData: false });
    expect(summarise(reviewsFromJudgeMeCsv(csv), { average: 4.97, count: 32 }).fromData).toBe(true);
  });
});

import { completeTheLook, suggestForBag, colourOf } from "@/lib/look";
import type { CardProduct } from "@/lib/card";

const card = (handle: string, type: string, title: string, o: Partial<CardProduct> = {}): CardProduct => ({
  id: handle, handle, title, type, price: 20, priceLabel: "£20", available: true, state: "in_stock", stateLabel: "In stock",
  quick: { variantId: handle, productHandle: handle, productTitle: title, price: { amount: "20", currencyCode: "GBP" } }, ...o,
});
const CAT = [
  card("wt", "Thobe", "White Saudi Thobe", { quick: null }),
  card("bt", "Thobe", "Black Saudi Thobe", { quick: null }),
  card("sh-black", "Shemagh", "Al-Mukallah Edition", { subtitle: "Royal Black" }),
  card("sh-white", "Shemagh", "Ar-Rawdah Edition", { subtitle: "Pristine White" }),
  card("sh-out", "Shemagh", "Sold Out Edition", { subtitle: "White", available: false }),
  card("k-white", "Kufi", "Masri Banded Kufi", { subtitle: "White" }),
  card("mat", "Prayer Mat", "Pocket Mat"),
];

describe("complete the look", () => {
  it("detects colour words", () => {
    expect(colourOf({ title: "Masri Banded Kufi", subtitle: "Grey" })).toBe("grey");
    expect(colourOf({ title: "Al-Qafsah Edition" })).toBeNull();
  });
  it("suggests one in-stock piece per complementary type, colour-matched first", () => {
    const look = completeTheLook(CAT[0], CAT);
    expect(look.map((c) => c.type)).toEqual(["Shemagh", "Kufi"]);
    expect(look[0].handle).toBe("sh-white"); // white thobe → white shemagh outranks black; sold-out is never offered
    expect(look[1].handle).toBe("k-white");
  });
  it("never suggests the product itself or products with no rule", () => {
    expect(completeTheLook(CAT[6], CAT)).toEqual([]);
    expect(completeTheLook(CAT[5], CAT).some((c) => c.handle === "k-white")).toBe(false);
  });
  it("smart bag offers exactly one missing, one-tap piece — or nothing", () => {
    expect(suggestForBag(["wt"], CAT)?.type).toBe("Shemagh");
    expect(suggestForBag([], CAT)).toBeNull();
    expect(suggestForBag(["wt", "sh-white", "k-white"], CAT)).toBeNull(); // outfit complete
  });
});

import { ukShippingRate } from "@/lib/shipping";
import site from "../data/site.json";
import content from "../data/content.json";

describe("free-delivery threshold", () => {
  it("is free at/above the threshold and charged below it", () => {
    expect(ukShippingRate(6000, 60, 3.95)).toMatchObject({ free: true, amountPence: 0 });
    expect(ukShippingRate(5999, 60, 3.95)).toMatchObject({ free: false, amountPence: 395 });
  });
  it("every customer-facing mention is a token resolved from data/site.json", () => {
    const t = `£${site.shipping.freeThresholdGBP}`;
    expect(content.config.announcement.text).toContain("{{freeThreshold}}");
    expect(resolveDeep(content.config.announcement.text)).toContain(t);
    expect(JSON.stringify(resolveDeep(content.config.sections))).toContain(`On orders of ${t} or more.`);
    expect(JSON.stringify(resolveDeep(site.policies))).toContain(`of ${t} or more`);
    expect(JSON.stringify(content.config.sections)).not.toMatch(/£\d/);
  });
});

import { attributionFrom, consentGranted, funnel, parseEvent } from "@/lib/analytics";
describe("measurement", () => {
  it("reads UTM + creator attribution", () => {
    expect(attributionFrom("?utm_source=tiktok&utm_campaign=eid&ref=amina")).toEqual({ source: "tiktok", medium: undefined, campaign: "eid", creator: "amina" });
    expect(attributionFrom("?x=1")).toBeUndefined();
  });
  it("requires explicit stored consent", () => {
    expect(consentGranted(null)).toBe(false);
    expect(consentGranted('{"analytics":false}')).toBe(false);
    expect(consentGranted("garbage")).toBe(false);
    expect(consentGranted('{"analytics":true}')).toBe(true);
  });
  it("validates events server-side", () => {
    const ok = { id: "abcdefgh12", name: "product_view", anonId: "anon-12345", sessionId: "sess-12345", path: "/products/x", handle: "x" };
    expect(parseEvent(ok)?.name).toBe("product_view");
    expect(parseEvent({ ...ok, name: "purchase" })).toBeNull(); // purchases only via the Stripe webhook
    expect(parseEvent({ ...ok, path: "https://evil" })).toBeNull();
    expect(parseEvent({ ...ok, id: "x" })).toBeNull();
  });
  it("computes the funnel only from real counts", () => {
    expect(funnel({ sessions: 1000, productViews: 400, addToBag: 40, checkoutStart: 20, purchases: 10, revenuePence: 35000 })).toMatchObject({ conversionRate: 1, aovPence: 3500, addRate: 10 });
    expect(funnel({ sessions: 0, productViews: 0, addToBag: 0, checkoutStart: 0, purchases: 0, revenuePence: 0 }).conversionRate).toBeNull();
  });
});

import { forProduct } from "@/lib/reviews";
it("filters imported reviews by product, newest first", () => {
  const r = (id: string, product: string, date: string) => ({ id, name: "A B.", rating: 5, body: "x", date, product, photos: [], verified: true });
  expect(forProduct([r("1", "a", "2026-01-01"), r("2", "b", "2026-02-01"), r("3", "a", "2026-03-01")], "a").map((x) => x.id)).toEqual(["3", "1"]);
});

describe("delivery copy follows the shipping settings", () => {
  it("publishes no delivery estimate or international claim until the owner enables them", async () => {
    const { resolveDeep, settingsOf } = await import("../src/lib/settings");
    const { DEFAULT_SHIPPING } = await import("../src/lib/shipping-config");
    const off = JSON.stringify(resolveDeep({ faq: site.faq, policies: site.policies }, settingsOf(DEFAULT_SHIPPING)));
    expect(off).not.toMatch(/2.5 business days/);
    expect(off).not.toMatch(/EU, the US/);
    expect(off).not.toMatch(/\{\{/);
    expect(off).toMatch(/United Kingdom only/);
    const on = JSON.stringify(resolveDeep(site.faq, settingsOf({ ...DEFAULT_SHIPPING, deliveryDays: { min: 2, max: 4 } })));
    expect(on).toMatch(/2–4 business days/);
  });
});
