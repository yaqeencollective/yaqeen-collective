import { describe, expect, it } from "vitest";
import { canRedeem, entriesCsv, earlyAccessLineOk, feetInchesToCm, forecast, getCampaign, hashToken, heightBand, inviteDraft, newToken, normalisePhone, parseUtm, planningCsv, TOKEN_RE, validateRegistration, campaignVisible, addMonths, type Campaign, type Row } from "../src/lib/campaign";

const c = getCampaign("winter-drop") as Campaign;
const good = { firstName: "Aisha", email: "Aisha@Example.invalid ", heightCm: "172", size: "m", colour: "charcoal grey", consent: false, source: "instagram", utm: { source: "instagram", campaign: "winter-launch", junk: "x" }, ref: "creator-1" };

describe("campaign configuration", () => {
  it("Winter Drop carries the founder's planned prices as plans, closed to the public by default; the gift box campaign is defined but off", () => {
    expect(c.earlyAccessPence).toBe(4499); expect(c.plannedStandardPence).toBe(5499);
    expect(c.public).toBe(false); expect(c.redemptionEnabled).toBe(false);
    expect(c.colours).toEqual(["Black", "Charcoal grey", "Navy"]);
    const g = getCampaign("gift-box")!; expect(g.kind).toBe("gift_box"); expect(g.registrationOpen).toBe(false); expect(g.public).toBe(false);
    expect(getCampaign("nope")).toBeNull(); expect(getCampaign("__proto__")).toBeNull();
  });
  it("is 404 on Production until public, visible on previews for testing", () => {
    expect(campaignVisible(c, { VERCEL_ENV: "production" })).toBe(false);
    expect(campaignVisible(c, { VERCEL_ENV: "preview" })).toBe(true);
    expect(campaignVisible({ ...c, public: true }, { VERCEL_ENV: "production" })).toBe(true);
    expect(campaignVisible(null)).toBe(false);
  });
});

describe("registration validation", () => {
  it("normalises a good registration and keeps marketing consent unticked unless ticked", () => {
    const r = validateRegistration(good, c, "2026-12-26");
    expect(r.ok && r.record).toMatchObject({ email: "aisha@example.invalid", firstName: "Aisha", heightCm: 172, size: "M", colour: "Charcoal grey", consent: false, chestCm: null, phone: null, dedupeKey: "campaign:winter-drop", retentionUntil: "2027-12-26", refCode: "creator-1" });
    expect(r.ok && r.record.utm).toEqual({ source: "instagram", campaign: "winter-launch" });
    expect(validateRegistration({ ...good, consent: true }, c, "2026-12-26")).toMatchObject({ ok: true, record: { consent: true } });
    expect(validateRegistration({ ...good, consent: "yes" }, c, "2026-12-26")).toMatchObject({ ok: true, record: { consent: false } });
  });
  it("accepts feet and inches and converts to centimetres", () => {
    expect(feetInchesToCm(5, 10)).toBe(178);
    const r = validateRegistration({ ...good, heightCm: undefined, heightFt: "5", heightIn: "10" }, c, "2026-12-26");
    expect(r.ok && r.record.heightCm).toBe(178);
  });
  it("rejects bad email, name, height, size, colour, chest and phone", () => {
    const bad = (o: Record<string, unknown>) => validateRegistration({ ...good, ...o }, c, "2026-12-26").ok;
    expect(bad({ email: "nope" })).toBe(false); expect(bad({ firstName: "" })).toBe(false); expect(bad({ firstName: "<script>" })).toBe(false);
    expect(bad({ heightCm: "90" })).toBe(false); expect(bad({ heightCm: "abc" })).toBe(false); expect(bad({ size: "XXXXL" })).toBe(false); expect(bad({ colour: "Pink" })).toBe(false);
    expect(bad({ chestCm: "30" })).toBe(false); expect(bad({ phone: "call me" })).toBe(false);
    expect(bad({ chestCm: "104", phone: "+44 7700 900123" })).toBe(true);
  });
  it("normalises phone numbers and strips unsafe UTM text", () => {
    expect(normalisePhone("+44 (0)7700 900123")).toBe("+4407700900123"); expect(normalisePhone("")).toBeNull(); expect(normalisePhone("12")).toBe("bad");
    expect(parseUtm({ source: "ig<b>", campaign: "x".repeat(200) }).source).toBe("igb"); expect(parseUtm({ campaign: "x".repeat(200) }).campaign?.length).toBe(60);
  });
  it("a closed (gift box) campaign cannot take registrations through the product validator", () => {
    expect(validateRegistration(good, getCampaign("gift-box")!, "2026-12-26").ok).toBe(false);
  });
  it("retention date adds whole months", () => { expect(addMonths("2026-12-31", 12)).toBe("2027-12-31"); expect(addMonths("2026-01-15", 6)).toBe("2026-07-15"); });
});

describe("early access tokens (single use, expiring, hashed)", () => {
  const open: Campaign = { ...c, redemptionEnabled: true };
  const e = { id: "e1", email: "a@b.invalid", status: "active", campaign: "winter-drop", redeem_expires_at: "2027-01-10T00:00:00Z", redeemed_at: null, redeem_started_at: null };
  it("generates unguessable tokens and stores only a hash", () => {
    const t = newToken(); expect(TOKEN_RE.test(t.token)).toBe(true); expect(t.hash).toBe(hashToken(t.token)); expect(t.hash).not.toContain(t.token); expect(newToken().token).not.toBe(t.token);
  });
  it("cannot be redeemed while the founder switch is off, however valid the link", () => {
    expect(canRedeem(e, c, new Date("2027-01-05T00:00:00Z"))).toEqual({ ok: false, reason: "disabled" });
  });
  it("redeems once, only before expiry, never while another purchase is in progress", () => {
    const now = new Date("2027-01-05T00:00:00Z");
    expect(canRedeem(e, open, now)).toEqual({ ok: true });
    expect(canRedeem(e, open, new Date("2027-01-11T00:00:00Z"))).toEqual({ ok: false, reason: "expired" });
    expect(canRedeem({ ...e, redeemed_at: "2027-01-02T00:00:00Z" }, open, now)).toEqual({ ok: false, reason: "used" });
    expect(canRedeem({ ...e, status: "converted" }, open, now)).toEqual({ ok: false, reason: "used" });
    expect(canRedeem({ ...e, status: "removed" }, open, now)).toEqual({ ok: false, reason: "inactive" });
    expect(canRedeem({ ...e, redeem_started_at: "2027-01-04T23:50:00Z" }, open, now)).toEqual({ ok: false, reason: "in_progress" });
    expect(canRedeem({ ...e, redeem_started_at: "2027-01-04T22:00:00Z" }, open, now)).toEqual({ ok: true });
    expect(canRedeem({ ...e, redeem_expires_at: null }, open, now)).toEqual({ ok: false, reason: "expired" });
  });
  it("an early access purchase is exactly one unit of the campaign product", () => {
    const products = [{ handle: "heavyweight-moroccan-djellaba", variants: [{ id: "v1" }] }, { handle: "other", variants: [{ id: "v2" }] }];
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 1 }], products, "heavyweight-moroccan-djellaba")).toBe(true);
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 2 }], products, "heavyweight-moroccan-djellaba")).toBe(false);
    expect(earlyAccessLineOk([{ variantId: "v2", quantity: 1 }], products, "heavyweight-moroccan-djellaba")).toBe(false);
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 1 }, { variantId: "v2", quantity: 1 }], products, "heavyweight-moroccan-djellaba")).toBe(false);
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 1 }], products, null)).toBe(false);
  });
});

describe("demand forecast and exports", () => {
  const rows: Row[] = [
    { colour: "Black", size: "M", height_cm: 178, source: "instagram", utm: { campaign: "winter" }, ref_code: null, consent: true, status: "active", email: "a@x.invalid" },
    { colour: "Black", size: "M", height_cm: 180, source: "tiktok", utm: null, ref_code: "c1", consent: false, status: "active", email: "b@x.invalid" },
    { colour: "Navy", size: "L", height_cm: 190, source: "instagram", utm: null, ref_code: null, consent: false, status: "active", email: "c@x.invalid" },
    { colour: "Navy", size: "L", height_cm: 170, source: "other", utm: null, ref_code: null, consent: false, status: "removed", email: "d@x.invalid" },
  ];
  it("counts demand by colour, size, height and source, excluding removed people", () => {
    const f = forecast(rows, c);
    expect(f.registrations).toBe(4); expect(f.unique).toBe(3); expect(f.withMarketingConsent).toBe(1);
    expect(f.byColour).toEqual({ Black: 2, Navy: 1 }); expect(f.bySize).toEqual({ M: 2, L: 1 });
    expect(f.byHeight["175 to 184 cm"]).toBe(2); expect(f.bySource.instagram).toBe(2); expect(f.byUtmCampaign.winter).toBe(1); expect(f.byReferral.c1).toBe(1);
    expect(f.grid.Black.M).toBe(2);
  });
  it("estimated inventory is labelled scenarios, rounded up per colour and size", () => {
    const f = forecast(rows, c);
    expect(f.scenarios.map((s) => s.pct)).toEqual([20, 30, 40]);
    expect((f.scenarios[0].units as Record<string, Record<string, number>>).Black.M).toBe(1);   // ceil(2 x 20%)
    expect(f.scenarios[2].total).toBe(2);                                                          // ceil(.8)=1 for Black M, ceil(.4)=1 for Navy L
  });
  it("exports neutralise spreadsheet formulas and the planning export holds no personal data", () => {
    expect(entriesCsv([{ first_name: "=HYPERLINK(\"x\")", email: "a@x.invalid" }])).toContain("\"'=HYPERLINK(");
    const csv = planningCsv(forecast(rows, c), c);
    expect(csv).toContain("Colour"); expect(csv).not.toMatch(/@|a@x/);
  });
  it("height bands", () => { expect(heightBand(160)).toBe("under 165 cm"); expect(heightBand(null)).toBe("unknown"); expect(heightBand(185)).toBe("185 cm and over"); });
});

describe("invitation draft", () => {
  const e = { first_name: "Aisha", colour: "Navy", size: "L", height_cm: 180 };
  it("without a link it promises nothing and says registering reserved nothing", () => {
    const d = inviteDraft(e, c, null);
    expect(d.body).toMatch(/do not have a purchase date yet/); expect(d.body).toMatch(/does not reserve stock/); expect(d.body).not.toMatch(/https?:/); expect(d.body).toContain("reply STOP");
    expect(d.subject + d.body).not.toMatch(/[—!]/);
  });
  it("with a link it names the planned early access price and that the link is private, single use and expires", () => {
    const d = inviteDraft(e, c, "https://yaqeencollective.com/winter-drop/claim/abc");
    expect(d.body).toMatch(/£44\.99/); expect(d.body).toMatch(/for you alone, works once and expires/); expect(d.body).toContain("Navy, size L");
    expect(d.body).not.toMatch(/£54\.99/);
  });
});
