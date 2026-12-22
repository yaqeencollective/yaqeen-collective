import { describe, expect, it } from "vitest";
import { customerPence, defaultIntlConfig, mergeIntl, offeredCountries, packedWeightG, parseIntlConfig, quoteInternational, type IntlConfig } from "../src/lib/intl-shipping";

// Test figures only: they are NOT Royal Mail prices. Real rates are entered by the founder from the official pages.
function cfg(over: Partial<IntlConfig> = {}): IntlConfig {
  const d = defaultIntlConfig();
  d.rates.standard = { "Zone A": [{ maxG: 100, priceGBP: 3 }, { maxG: 500, priceGBP: 5.5 }, { maxG: 2000, priceGBP: 12.2 }] };
  d.rates.tracked = { "Zone A": [{ maxG: 2000, priceGBP: 15 }] };
  d.countries.FR = { ...d.countries.FR, zone: "Zone A", trackedZone: null, status: "enabled", dutiesNote: "Import VAT may be charged on delivery.", verifiedOn: "2026-12-20", restriction: "" };
  return { ...d, enabled: true, packagingWeightG: 50, ...over };
}

describe("international shipping engine", () => {
  it("rounds postage plus 1.50 handling UP to the next pound", () => {
    expect(customerPence(3, 1.5, true)).toBe(500);
    expect(customerPence(5.5, 1.5, true)).toBe(700);
    expect(customerPence(12.2, 1.5, true)).toBe(1400);
    expect(customerPence(3.5, 1.5, true)).toBe(500);
    expect(customerPence(3, 1.5, false)).toBe(450);
  });
  it("picks the band from packed weight and charges the server price", () => {
    const q = quoteInternational(cfg(), "fr", "standard", 100);
    expect(q).toMatchObject({ ok: true, bandMaxG: 100, postagePence: 300, amountPence: 500, zone: "Zone A" });
    expect(quoteInternational(cfg(), "FR", "standard", 101)).toMatchObject({ ok: true, bandMaxG: 500, amountPence: 700 });
    expect(quoteInternational(cfg(), "FR", "tracked", 1500)).toMatchObject({ ok: true, amountPence: 1700 });
  });
  it("refuses over 2kg, missing weight, disabled master switch and unverified or blocked countries", () => {
    expect(quoteInternational(cfg(), "FR", "standard", 2001)).toMatchObject({ ok: false, error: "overweight" });
    expect(quoteInternational(cfg(), "FR", "standard", null)).toMatchObject({ ok: false, error: "no_weight" });
    expect(quoteInternational(cfg({ enabled: false }), "FR", "standard", 100)).toMatchObject({ ok: false, error: "disabled" });
    expect(quoteInternational(cfg(), "DE", "standard", 100)).toMatchObject({ ok: false, error: "country_unavailable" });
    expect(quoteInternational(cfg(), "RU", "standard", 100)).toMatchObject({ ok: false, error: "country_unavailable" });
    expect(quoteInternational(cfg(), "GB", "standard", 100)).toMatchObject({ ok: false, error: "country_unavailable" });
    expect(quoteInternational(cfg(), "XX", "standard", 100)).toMatchObject({ ok: false });
  });
  it("never invents weights: any unweighed item or unweighed packaging gives no weight", () => {
    expect(packedWeightG(cfg(), [{ weightG: 200, quantity: 2 }])).toBe(450);
    expect(packedWeightG(cfg(), [{ weightG: 200, quantity: 1 }, { weightG: null, quantity: 1 }])).toBeNull();
    expect(packedWeightG(cfg(), [{ weightG: 0, quantity: 1 }])).toBeNull();
    expect(packedWeightG(cfg({ packagingWeightG: null }), [{ weightG: 200, quantity: 1 }])).toBeNull();
    expect(packedWeightG(cfg(), [])).toBeNull();
  });
  it("offers only enabled, zoned, priced destinations and nothing by default", () => {
    expect(offeredCountries(defaultIntlConfig())).toEqual([]);
    expect(offeredCountries(cfg()).map((c) => c.code)).toEqual(["FR"]);
    expect(offeredCountries(cfg({ enabled: false }))).toEqual([]);
  });
  it("validation: cannot enable without zone, check date, duties note, rates, or packaging weight", () => {
    const base = JSON.parse(JSON.stringify(cfg()));
    expect(parseIntlConfig(base).ok).toBe(true);
    for (const patch of [{ zone: null }, { verifiedOn: null }, { dutiesNote: "" }, { zone: "No such zone" }]) {
      const bad = JSON.parse(JSON.stringify(base)); bad.countries.FR = { ...bad.countries.FR, ...patch };
      expect(parseIntlConfig(bad).ok).toBe(false);
    }
    expect(parseIntlConfig({ ...base, packagingWeightG: null }).ok).toBe(false);
    expect(parseIntlConfig({ ...base, rates: { standard: { Z: [{ maxG: 3000, priceGBP: 5 }] } } }).ok).toBe(false);
    expect(parseIntlConfig({ ...base, rates: { standard: { Z: [{ maxG: 500, priceGBP: 5 }, { maxG: 400, priceGBP: 6 }] } } }).ok).toBe(false);
    expect(parseIntlConfig({ ...base, handlingGBP: -1 }).ok).toBe(false);
  });
  it("a malformed stored value falls back to the safe default (international off)", () => {
    expect(mergeIntl({ enabled: true, handlingGBP: "x" }).enabled).toBe(false);
    expect(mergeIntl(null).enabled).toBe(false);
  });
});

import { ratesToText, textToRates } from "../src/lib/intl-shipping";
describe("rate paste format", () => {
  it("round-trips and rejects bad lines", () => {
    const r = textToRates("Zone A, 500, 5.50\nZone A, 100, 3.00\nZone B, 2000, 20");
    expect(r.ok && r.value["Zone A"].map((b) => b.maxG)).toEqual([100, 500]);
    expect(r.ok && ratesToText(r.value)).toContain("Zone B, 2000, 20.00");
    expect(textToRates("Zone A, 100").ok).toBe(false);
    expect(textToRates("Zone A, 3000, 5").ok).toBe(false);
    expect(textToRates("Zone A, 100, 0").ok).toBe(false);
  });
});

import { intlPolicySections } from "../src/lib/intl-shipping";
describe("policy copy", () => {
  it("appears only while a destination is offered, and includes the per-country duties note", () => {
    expect(intlPolicySections("shipping", [])).toEqual([]);
    const s = intlPolicySections("shipping", [{ name: "France", dutiesNote: "Import VAT may be due on delivery." }]);
    expect(JSON.stringify(s)).toContain("France: Import VAT may be due on delivery.");
    expect(JSON.stringify(s)).toContain("Orders over 2kg");
    expect(intlPolicySections("returns", [{ name: "France", dutiesNote: "" }])).toHaveLength(1);
    expect(intlPolicySections("about", [{ name: "France", dutiesNote: "" }])).toEqual([]);
  });
});

describe("pence validation is float-safe", () => {
  it("accepts prices like 8.20, 4.35 and 0.07 and rejects half-pennies", () => {
    for (const p of [8.2, 4.35, 0.07, 14.1, 3.45]) expect(textToRates(`Z, 100, ${p}`).ok, String(p)).toBe(true);
    expect(textToRates("Z, 100, 3.456").ok).toBe(false);
  });
});

import { recommendedService, quoteAll, zoneFor } from "../src/lib/intl-shipping";
import { SEED_COUNTRIES, EU_MEMBERS } from "../src/lib/intl-seed";

describe("Royal Mail tables as supplied (review date 20 Dec 2026)", () => {
  const d = () => { const c = defaultIntlConfig(); c.enabled = true; c.packagingWeightG = 50; return c; };
  const on = (c: IntlConfig, code: string) => { c.countries[code] = { ...c.countries[code], status: "enabled", verifiedOn: "2026-12-20" }; return c; };
  it("ships OFF: nothing is offered by default, even with the master switch on and packaging weighed", () => {
    expect(defaultIntlConfig().enabled).toBe(false);
    expect(offeredCountries(d())).toEqual([]);
    for (const [, r] of Object.entries(d().countries)) expect(r.status).not.toBe("enabled");
  });
  it("every mapped country points at a real Standard zone and (where listed) a real Tracked group", () => {
    const c = defaultIntlConfig();
    for (const [code, , z, t] of SEED_COUNTRIES) {
      expect(c.rates.standard[z], code).toBeDefined();
      if (t) expect(c.rates.tracked[t], code).toBeDefined();
    }
    expect(SEED_COUNTRIES.length).toBeGreaterThan(60);
  });
  it("Standard prices match the supplied table (customer price = ceil(postage + 1.50))", () => {
    const c = on(d(), "FR");                      // Europe Zone 1
    expect(quoteInternational(c, "FR", "standard", 1000)).toMatchObject({ ok: true, postagePence: 1095, amountPence: 1300, bandMaxG: 1000, zone: "Europe Zone 1" });
    expect(quoteInternational(c, "FR", "standard", 100)).toMatchObject({ postagePence: 660, amountPence: 900 });
    expect(quoteInternational(c, "FR", "standard", 101)).toMatchObject({ postagePence: 660, bandMaxG: 250 });
    expect(quoteInternational(c, "FR", "standard", 2000)).toMatchObject({ postagePence: 1200, amountPence: 1400 });
    expect(quoteInternational(on(d(), "US"), "US", "standard", 500)).toMatchObject({ postagePence: 1940, amountPence: 2100, zone: "World Zone 3" });
    expect(quoteInternational(on(d(), "AU"), "AU", "standard", 1500)).toMatchObject({ postagePence: 3425, amountPence: 3600, zone: "World Zone 2" });
  });
  it("Tracked is priced per country or group, with its own bands (starting at 250g)", () => {
    const c = on(on(on(d(), "IE"), "DE"), "US");
    expect(quoteInternational(c, "IE", "tracked", 1250)).toMatchObject({ postagePence: 1030, amountPence: 1200, zone: "Ireland" });
    expect(quoteInternational(c, "DE", "tracked", 250)).toMatchObject({ postagePence: 815, amountPence: 1000 });
    expect(quoteInternational(c, "US", "tracked", 1500)).toMatchObject({ postagePence: 2020, zone: "USA / World Zone 3" });
    expect(zoneFor(c.countries.IE, "standard")).toBe("Europe Zone 1");
  });
  it("recommends Tracked when it costs the customer the same or less, otherwise Standard", () => {
    const c = on(on(d(), "IE"), "FR");
    // Ireland 500g: standard 8.80 -> 11.00, tracked 8.80 -> 11.00 (equal) => tracked
    expect(recommendedService(quoteAll(c, "IE", 500))).toBe("tracked");
    // France 100g: standard 6.60 -> 9.00, tracked 9.90 (250g band) -> 12.00 => standard
    expect(recommendedService(quoteAll(c, "FR", 100))).toBe("standard");
    expect(recommendedService([])).toBeNull();
  });
  it("EU members are Ready (awaiting approval, not offered); the US, Russia and Belarus are never ready", () => {
    const c = defaultIntlConfig();
    for (const code of EU_MEMBERS) expect(c.countries[code].status, code).toBe("ready");
    expect(c.countries.US.status).toBe("unverified");
    expect(c.countries.RU.status).toBe("blocked"); expect(c.countries.BY.status).toBe("blocked");
    expect(c.countries.FR.dutiesNote).toMatch(/EUR 3/);
    expect(quoteInternational(d(), "FR", "standard", 500)).toMatchObject({ ok: false, error: "country_unavailable" });
  });
  it("an enabled country with no Tracked group simply offers Standard only", () => {
    const c = on(d(), "SG");
    c.countries.SG = { ...c.countries.SG, trackedZone: "No such group" };
    expect(offeredCountries(c).find((x) => x.code === "SG")?.services).toEqual(["standard"]);
  });
  it("the default configuration passes its own validation", () => {
    const c = defaultIntlConfig(); c.enabled = true; c.packagingWeightG = 50;
    expect(parseIntlConfig(JSON.parse(JSON.stringify(c))).ok).toBe(true);
  });
});
