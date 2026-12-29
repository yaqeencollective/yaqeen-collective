import { describe, expect, it } from "vitest";
import { acceptsRegistration, allocationLeft, applySettings, canRedeem, countdownFor, CONSENT, entriesCsv, earlyAccessLineOk, feetInchesToCm, forecast, supplierPlan, getCampaign, hashToken, heightBand, inviteDraft, newToken, parseCampaignSettings, parseUtm, planningCsv, redemptionOpen, TOKEN_RE, validateRegistration, campaignVisible, addMonths, type Campaign, type Row } from "../src/lib/campaign";

const c = getCampaign("winter-drop") as Campaign;
const good = { firstName: "Aisha", email: "Aisha@Example.invalid ", heightCm: "172", size: "m", colour: "charcoal grey", consent: false, source: "instagram", utm: { source: "instagram", campaign: "winter-launch", junk: "x" }, ref: "creator-1" };

describe("campaign configuration", () => {
  it("the shipped file holds NO prices: they are private founder settings; purchases are off; the gift box campaign is defined but off", () => {
    expect(c.earlyAccessPence).toBeNull(); expect(c.standardPence).toBeNull();
    expect(JSON.stringify(require("../data/campaigns.json").campaigns)).not.toMatch(/Pence|4499|5499/);
    expect(c.public).toBe(false); expect(c.redemptionEnabled).toBe(false); expect(c.state).toBe("register_interest");
    expect(c.colours).toEqual(["Black", "Charcoal grey", "Navy"]);
    const g = getCampaign("gift-box")!; expect(g.kind).toBe("gift_box"); expect(g.state).toBe("coming_soon"); expect(g.registrationOpen).toBe(false); expect(g.public).toBe(false);
    expect(getCampaign("nope")).toBeNull(); expect(getCampaign("__proto__")).toBeNull();
  });
  it("is 404 on Production until public, visible on previews for testing", () => {
    expect(campaignVisible(c, { VERCEL_ENV: "production" })).toBe(false); expect(campaignVisible(c, { VERCEL_ENV: "preview" })).toBe(true);
    expect(campaignVisible({ ...c, public: true }, { VERCEL_ENV: "production" })).toBe(true); expect(campaignVisible(null)).toBe(false);
  });
  it("the four launch states decide what is possible", () => {
    const st = (state: Campaign["state"], more: Partial<Campaign> = {}) => ({ ...c, state, ...more }) as Campaign;
    expect(acceptsRegistration(st("coming_soon"))).toBe(false); expect(acceptsRegistration(st("register_interest"))).toBe(true);
    expect(acceptsRegistration(st("exclusive_preorder"))).toBe(false); expect(acceptsRegistration(st("public"))).toBe(true);   // free registration stays open indefinitely, also after general release
    expect(redemptionOpen(st("register_interest", { redemptionEnabled: true }))).toBe(false);     // the switch alone is not enough
    expect(redemptionOpen(st("exclusive_preorder", { redemptionEnabled: false }))).toBe(false);   // the state alone is not enough
    expect(redemptionOpen(st("exclusive_preorder", { redemptionEnabled: true }))).toBe(true);
  });
  it("Instagram, TikTok and WhatsApp are recorded as attribution sources; anything else is 'other'", () => {
    for (const src of ["instagram", "tiktok", "whatsapp"]) expect(validateRegistration({ ...good, source: src }, c, "2026-12-26")).toMatchObject({ ok: true, record: { source: src } });
    expect(validateRegistration({ ...good, source: "carrier-pigeon" }, c, "2026-12-26")).toMatchObject({ ok: true, record: { source: "other" } });
  });
  it("supplier plan: registrations x assumed conversion + buffer, minimum order topped up, cost only when a unit cost is given", () => {
    const grid = { Black: { M: 10, L: 5, XL: 0 }, Navy: { M: 2, L: 0, XL: 0 } };
    const p = supplierPlan({ grid }, { conversionPct: 30, bufferPct: 10 });
    expect(p.lines.find((l) => l.colour === "Black" && l.size === "M")?.units).toBe(4);   // ceil(10*.30*1.1)=4
    expect(p.lines.find((l) => l.colour === "Black" && l.size === "XL")?.units).toBe(0);  // no demand, nothing recommended
    expect(p.units).toBe(4 + 2 + 1); expect(p.costPence).toBeNull(); expect(p.withinBudget).toBeNull();
    const m = supplierPlan({ grid }, { conversionPct: 30, moqPerColour: 10, unitCostPence: 2000, budgetPence: 20000 });
    expect(m.perColour.Black).toBe(10); expect(m.perColour.Navy).toBe(10); expect(m.units).toBe(20); expect(m.costPence).toBe(40000); expect(m.withinBudget).toBe(false);
    expect(supplierPlan({ grid: { Black: { M: 0 } } }, { conversionPct: 50, moqPerColour: 10 }).units).toBe(0);   // no demand, no minimum forced
  });
  it("three price tiers are accepted in rising order and refused out of order", () => {
    expect(parseCampaignSettings({ "winter-drop": { preorderPence: 4499, earlyAccessPence: 4999, standardPence: 5499 } }).ok).toBe(true);
    expect(parseCampaignSettings({ "winter-drop": { preorderPence: 5999, earlyAccessPence: 4999, standardPence: 5499 } }).ok).toBe(false);
    expect(parseCampaignSettings({ "winter-drop": { preorderPence: 44.99 } }).ok).toBe(false);
  });
  it("intent answers are counted separately from general interest, and the firm floor counts only 'yes, definitely'", () => {
    const rows = [["definite", "Black", "M"], ["definite", "Black", "M"], ["maybe", "Navy", "L"], ["wait", "Navy", "L"], [null, "Navy", "L"]].map(([i, col, sz], n) => ({ purchase_intent: i as "definite" | "maybe" | "wait" | null, colour: col, size: sz, height_cm: 180, source: "whatsapp", utm: null, ref_code: null, consent: false, status: "active", email: `p${n}@x.invalid` }));
    const f = forecast(rows, c);
    expect(f.intent).toEqual({ definite: 2, maybe: 1, wait: 1, unanswered: 1 }); expect(f.strongGrid.Black.M).toBe(2); expect(f.strongGrid.Navy.L).toBe(0);
    expect(supplierPlan(f, { conversionPct: 30 }).strongUnits).toBe(2);
  });
  it("a countdown appears only when the date is genuinely confirmed", () => {
    expect(countdownFor({ ...c, countdownAt: "2027-02-01", datesConfirmed: false })).toBeNull();
    expect(countdownFor({ ...c, countdownAt: "2027-02-01", datesConfirmed: true })).toBe("2027-02-01");
    expect(countdownFor({ ...c, countdownAt: null, datesConfirmed: true })).toBeNull();
  });
  it("private settings are validated: prices in whole pence, dates, limits, and purchases cannot be switched on outside the pre-order state", () => {
    expect(parseCampaignSettings({ "winter-drop": { state: "register_interest", earlyAccessPence: 4499, standardPence: 5499, perCustomerLimit: 1 } }).ok).toBe(true);
    for (const bad of [{ state: "nope" }, { earlyAccessPence: 12.5 }, { earlyAccessPence: -1 }, { startsAt: "tomorrow" }, { perCustomerLimit: 9 }, { allocationUnits: 0 }, { earlyAccessDays: 100 }, { startsAt: "2027-02-10", endsAt: "2027-02-01" }, { redemptionEnabled: true, state: "register_interest" }, { state: "exclusive_preorder", redemptionEnabled: true }]) expect(parseCampaignSettings({ "winter-drop": bad }).ok, JSON.stringify(bad)).toBe(false);
    expect(parseCampaignSettings({ "winter-drop": { state: "exclusive_preorder", redemptionEnabled: true, earlyAccessPence: 4499 } }).ok).toBe(true);
    expect(parseCampaignSettings({ nope: {} }).ok).toBe(false);
  });
  it("applying settings layers them over the defaults, and a stored unsafe combination can never open purchases", () => {
    const m = applySettings(c, { earlyAccessPence: 4499, state: "exclusive_preorder", redemptionEnabled: true, earlyAccessDays: 10 });
    expect(m.earlyAccessPence).toBe(4499); expect(m.inviteValidDays).toBe(10); expect(redemptionOpen(m)).toBe(true);
    expect(redemptionOpen(applySettings(c, { state: "register_interest", redemptionEnabled: true }))).toBe(false);
  });
  it("early access allocation counts claimed units", () => {
    expect(allocationLeft({ ...c, allocationUnits: null }, 999)).toBe(true); expect(allocationLeft({ ...c, allocationUnits: 10 }, 9)).toBe(true); expect(allocationLeft({ ...c, allocationUnits: 10 }, 10)).toBe(false);
  });
});

describe("registration validation", () => {
  it("normalises a good registration and keeps marketing consent unticked unless ticked", () => {
    const r = validateRegistration(good, c, "2026-12-26");
    expect(r.ok && r.record).toMatchObject({ email: "aisha@example.invalid", firstName: "Aisha", heightCm: null, size: "M", colour: "Charcoal grey", secondColour: null, consent: false, consentVersion: null, consentText: null, dedupeKey: "campaign:winter-drop", retentionUntil: "2027-12-26", refCode: "creator-1" });
    expect(r.ok && r.record.utm).toEqual({ source: "instagram", campaign: "winter-launch" });
    expect(validateRegistration({ ...good, consent: true }, c, "2026-12-26")).toMatchObject({ ok: true, record: { consent: true, consentVersion: CONSENT.version, consentText: CONSENT.text } });
    expect(CONSENT.text).toBe("Also send me general marketing emails about other new collections, offers and giveaways from Yaqeen. This is separate from Winter Collection updates, which you are already asking for above.");
    expect(validateRegistration({ ...good, consent: "yes" }, c, "2026-12-26")).toMatchObject({ ok: true, record: { consent: false } });
  });
  it("needs only an email, a colour and a usual size: name is optional and height is not collected", () => {
    expect(feetInchesToCm(5, 10)).toBe(178);                                   // kept for later height-based sizing
    const r = validateRegistration({ email: "a@example.invalid", colour: "Black", size: "Not sure", heightCm: "172" }, c, "2026-12-27");
    expect(r.ok && r.record).toMatchObject({ firstName: null, heightCm: null, size: "Not sure", colour: "Black" });
    expect(validateRegistration({ email: "a@example.invalid", colour: "Black" }, c, "2026-12-27").ok).toBe(false);   // size is required
    expect(validateRegistration({ email: "a@example.invalid", size: "M" }, c, "2026-12-27").ok).toBe(false);          // colour is required
    expect(validateRegistration({ colour: "Black", size: "M" }, c, "2026-12-27").ok).toBe(false);                     // email is required
  });
  it("rejects bad email, name, height, size, colour, chest and phone", () => {
    const bad = (o: Record<string, unknown>) => validateRegistration({ ...good, ...o }, c, "2026-12-26").ok;
    expect(bad({ email: "nope" })).toBe(false); expect(bad({ firstName: "" })).toBe(true); expect(bad({ firstName: "<script>" })).toBe(false);
    expect(bad({ size: "XXXXL" })).toBe(false); expect(bad({ colour: "Pink" })).toBe(false);
    expect(bad({ secondColour: "Pink" })).toBe(false); expect(bad({ secondColour: "Navy" })).toBe(true); expect(bad({ secondColour: "navy" })).toBe(true);
  });
  it("a second colour equal to the first is dropped; chest and phone are no longer collected at all", () => {
    expect(validateRegistration({ ...good, secondColour: "charcoal grey" }, c, "2026-12-26")).toMatchObject({ ok: true, record: { secondColour: null } });
    expect(validateRegistration({ ...good, secondColour: "Navy", chestCm: 100, phone: "07700900123" }, c, "2026-12-26")).toMatchObject({ ok: true, record: { secondColour: "Navy" } });
    const r = validateRegistration({ ...good, chestCm: 100, phone: "07700900123" }, c, "2026-12-26"); expect(r.ok && Object.keys(r.record)).not.toContain("phone"); expect(r.ok && Object.keys(r.record)).not.toContain("chestCm");
  });
  it("strips unsafe UTM text", () => {
    expect(parseUtm({ source: "ig<b>", campaign: "x".repeat(200) }).source).toBe("igb"); expect(parseUtm({ campaign: "x".repeat(200) }).campaign?.length).toBe(60);
  });
  it("a closed (gift box) campaign cannot take registrations through the product validator", () => {
    expect(validateRegistration(good, getCampaign("gift-box")!, "2026-12-26").ok).toBe(false);
  });
  it("retention date adds whole months", () => { expect(addMonths("2026-12-31", 12)).toBe("2027-12-31"); expect(addMonths("2026-01-15", 6)).toBe("2026-07-15"); });
});

describe("early access tokens (single use, expiring, hashed)", () => {
  const open: Campaign = { ...c, redemptionEnabled: true, state: "exclusive_preorder" };
  const e = { id: "e1", email: "a@b.invalid", status: "active", campaign: "winter-drop", redeem_expires_at: "2027-01-10T00:00:00Z", redeemed_at: null, redeem_started_at: null };
  it("generates unguessable tokens and stores only a hash", () => {
    const t = newToken(); expect(TOKEN_RE.test(t.token)).toBe(true); expect(t.hash).toBe(hashToken(t.token)); expect(t.hash).not.toContain(t.token); expect(newToken().token).not.toBe(t.token);
  });
  it("cannot be redeemed while the founder switch is off, however valid the link", () => {
    expect(canRedeem(e, c, new Date("2027-01-05T00:00:00Z"))).toEqual({ ok: false, reason: "disabled" });
    expect(canRedeem(e, { ...open, redemptionEnabled: false }, new Date("2027-01-05T00:00:00Z"))).toEqual({ ok: false, reason: "disabled" });
    expect(canRedeem(e, { ...open, state: "register_interest" }, new Date("2027-01-05T00:00:00Z"))).toEqual({ ok: false, reason: "disabled" });
  });
  it("redeems once, only before expiry, never while another purchase is in progress", () => {
    const now = new Date("2027-01-05T00:00:00Z");
    expect(canRedeem(e, open, now)).toEqual({ ok: true });
    expect(canRedeem(e, { ...open, startsAt: "2027-02-01" }, now)).toEqual({ ok: false, reason: "not_started" });
    expect(canRedeem(e, { ...open, endsAt: "2027-01-02" }, now)).toEqual({ ok: false, reason: "ended" });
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
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 2 }], products, "heavyweight-moroccan-djellaba", 2)).toBe(true);
    expect(earlyAccessLineOk([{ variantId: "v1", quantity: 3 }], products, "heavyweight-moroccan-djellaba", 2)).toBe(false);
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
  it("with a link it names exclusive introductory pricing but never writes a price or a discount, and carries an unsubscribe link", () => {
    const d = inviteDraft(e, { ...c, earlyAccessPence: 4499, standardPence: 5499 }, "https://yaqeencollective.com/winter-drop/claim/abc", "https://yaqeencollective.com/winter-drop/unsubscribe/xyz");
    expect(d.body).toMatch(/exclusive introductory pricing/); expect(d.body).toMatch(/for you alone, works once and expires/); expect(d.body).toContain("Navy, size L");
    expect(d.body).not.toMatch(/£|\d+% off|44\.99|54\.99/); expect(d.body).toContain("unsubscribe/xyz");
  });
});

import { discountStats } from "@/lib/campaign";
describe("discountStats", () => {
  it("counts links and the exact saving", () => {
    const past = "2020-01-01T00:00:00Z", future = "2999-01-01T00:00:00Z";
    const s = discountStats([
      { invite_issued: false, redeem_expires_at: null, redeemed_at: null },
      { invite_issued: true, redeem_expires_at: future, redeemed_at: null },
      { invite_issued: true, redeem_expires_at: past, redeemed_at: null },
      { invite_issued: true, redeem_expires_at: future, redeemed_at: "2026-12-01" },
    ], { earlyAccessPence: 4999, standardPence: 5499 });
    expect(s).toMatchObject({ issued: 3, outstanding: 1, expired: 1, redeemed: 1, unitSavingPence: 500, totalSavingPence: 500 });
  });
});
