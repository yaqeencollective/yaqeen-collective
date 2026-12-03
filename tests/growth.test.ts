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
