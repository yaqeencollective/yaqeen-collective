/**
 * International shipping: ONE pure module (unit-tested) that turns an order's packed weight and a destination into the exact price the customer pays.
 * Nothing here is a built-in rate. Postage prices, zone mapping and weights are entered by the founder from the official Royal Mail pages
 * (see `sources`) and each country is OFF until it is marked enabled with a verified zone. A missing weight, rate, zone or an overweight
 * parcel makes a destination unavailable, never guessed. Used by the quote API, the checkout API and the dashboard.
 *
 * Price rule (founder, 20 Dec 2026): customer price = Royal Mail online postage for the band and zone, plus the packaging and handling
 * allowance (default GBP 1.50), the sum then rounded UP to the next whole pound. The UK rule (free over the threshold, flat price) is unchanged
 * and lives in shipping.ts / shipping-config.ts.
 */
export const SERVICES = ["standard", "tracked"] as const;
export type Service = (typeof SERVICES)[number];
export const SERVICE_LABEL: Record<Service, string> = { standard: "Royal Mail International Standard", tracked: "Royal Mail International Tracked" };
export const MAX_PARCEL_G = 2000;

export type Band = { maxG: number; priceGBP: number };
/** zone name (free text, as the founder reads it on royalmail.com) -> bands, ascending by maxG. */
export type RateTable = Record<string, Band[]>;
export type CountryStatus = "enabled" | "blocked" | "unverified";
export type CountryRule = {
  name: string;
  zone: string | null;
  standard: boolean;
  tracked: boolean;
  status: CountryStatus;
  /** Duties, import VAT and restrictions as the customer is told (e.g. who pays at the border). Required to enable. */
  dutiesNote: string;
  /** Why it is blocked or what is still unverified. */
  restriction: string;
  /** ISO date the destination rules were last checked against the official source. */
  verifiedOn: string | null;
};
export type RateSource = { service: Service | "zones" | "customs"; url: string; priceListDate: string | null; reviewedOn: string | null; note: string };
export type IntlConfig = {
  /** Master switch. Off = UK only whatever else is set. */
  enabled: boolean;
  handlingGBP: number;
  roundUpToPound: boolean;
  /** Weight of the outer packaging added to the product weight. null = not yet weighed (international stays off). */
  packagingWeightG: number | null;
  rates: Record<Service, RateTable>;
  countries: Record<string, CountryRule>;
  sources: RateSource[];
};

const DEFAULT_SOURCES: RateSource[] = [
  { service: "standard", url: "https://www.royalmail.com/sending/international/international-standard", priceListDate: null, reviewedOn: null, note: "Use the ONLINE postage column, by zone and weight band, up to 2kg." },
  { service: "tracked", url: "https://www.royalmail.com/sending/international/international-tracked", priceListDate: null, reviewedOn: null, note: "Online postage; check the country is covered by tracking." },
  { service: "zones", url: "https://www.royalmail.com/sending/international/country-guides", priceListDate: null, reviewedOn: null, note: "Country guides give each country's zone, restrictions, prohibited items and customs requirements." },
];

const UNVERIFIED = "Zone, rates and customs rules not yet checked against the official sources.";
const c = (name: string): CountryRule => ({ name, zone: null, standard: true, tracked: true, status: "unverified", dutiesNote: "", restriction: UNVERIFIED, verifiedOn: null });
const blocked = (name: string, why: string): CountryRule => ({ name, zone: null, standard: false, tracked: false, status: "blocked", dutiesNote: "", restriction: why, verifiedOn: null });

const SEED: [string, string][] = [
  ["IE", "Ireland"], ["FR", "France"], ["DE", "Germany"], ["NL", "Netherlands"], ["BE", "Belgium"], ["ES", "Spain"], ["IT", "Italy"], ["PT", "Portugal"], ["AT", "Austria"],
  ["SE", "Sweden"], ["DK", "Denmark"], ["FI", "Finland"], ["NO", "Norway"], ["CH", "Switzerland"], ["PL", "Poland"], ["US", "United States"], ["CA", "Canada"],
  ["AU", "Australia"], ["NZ", "New Zealand"], ["AE", "United Arab Emirates"], ["SA", "Saudi Arabia"], ["QA", "Qatar"], ["KW", "Kuwait"], ["BH", "Bahrain"], ["OM", "Oman"],
  ["MY", "Malaysia"], ["SG", "Singapore"], ["ID", "Indonesia"], ["PK", "Pakistan"], ["IN", "India"], ["BD", "Bangladesh"], ["TR", "Turkey"], ["EG", "Egypt"], ["MA", "Morocco"],
  ["ZA", "South Africa"], ["JO", "Jordan"],
];
const BLOCKED_SEED: [string, string, string][] = [
  ["RU", "Russia", "Not offered: sanctions and postal suspensions. Re-check only against the official source."], ["BY", "Belarus", "Not offered: sanctions and postal suspensions."],
  ["IR", "Iran", "Not offered: sanctions."], ["KP", "North Korea", "Not offered: sanctions."], ["SY", "Syria", "Not offered: sanctions."], ["CU", "Cuba", "Not offered: restrictions."],
];

export function defaultIntlConfig(): IntlConfig {
  const countries: Record<string, CountryRule> = {};
  for (const [k, n] of SEED) countries[k] = c(n);
  for (const [k, n, w] of BLOCKED_SEED) countries[k] = blocked(n, w);
  return { enabled: false, handlingGBP: 1.5, roundUpToPound: true, packagingWeightG: null, rates: { standard: {}, tracked: {} }, countries, sources: DEFAULT_SOURCES.map((s) => ({ ...s })) };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const pence = (gbp: number) => Math.round(gbp * 100);
/** True when the amount is a whole number of pence (tolerant of float error: 8.2 * 100 is 819.9999999999999). */
const wholePence = (gbp: number) => Math.abs(gbp * 100 - Math.round(gbp * 100)) < 1e-6;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseRates(raw: unknown): { ok: true; value: RateTable } | { ok: false; error: string } {
  if (!isObj(raw)) return { ok: true, value: {} };
  const out: RateTable = {};
  for (const [zone, bands] of Object.entries(raw)) {
    const z = zone.trim();
    if (!z || z.length > 40) return { ok: false, error: "Zone names must be 1 to 40 characters." };
    if (!Array.isArray(bands) || bands.length > 20) return { ok: false, error: `Rates for ${z} must be a list of weight bands.` };
    let last = 0;
    const list: Band[] = [];
    for (const b of bands) {
      const maxG = Number((b as Band)?.maxG), price = Number((b as Band)?.priceGBP);
      if (!Number.isInteger(maxG) || maxG <= last || maxG > MAX_PARCEL_G) return { ok: false, error: `${z}: weight bands must rise in whole grams and stop at ${MAX_PARCEL_G}g.` };
      if (!Number.isFinite(price) || price <= 0 || price > 200 || !wholePence(price)) return { ok: false, error: `${z}: each price must be a positive number of pounds in whole pence (up to £200).` };
      list.push({ maxG, priceGBP: price }); last = maxG;
    }
    if (list.length) out[z] = list;
  }
  return { ok: true, value: out };
}

export function parseIntlConfig(raw: unknown): { ok: true; value: IntlConfig } | { ok: false; error: string } {
  if (!isObj(raw)) return { ok: false, error: "Invalid international shipping settings." };
  const base = defaultIntlConfig();
  const handling = Number(raw.handlingGBP ?? base.handlingGBP);
  if (!Number.isFinite(handling) || handling < 0 || handling > 20 || !wholePence(handling)) return { ok: false, error: "Packaging and handling must be £0 to £20 in whole pence." };
  const pw = raw.packagingWeightG === null || raw.packagingWeightG === undefined || raw.packagingWeightG === "" ? null : Number(raw.packagingWeightG);
  if (pw !== null && (!Number.isInteger(pw) || pw < 0 || pw > 1000)) return { ok: false, error: "Packaging weight must be whole grams, 0 to 1000." };
  const rates = {} as Record<Service, RateTable>;
  const rr = isObj(raw.rates) ? raw.rates : {};
  for (const s of SERVICES) { const r = parseRates(rr[s]); if (!r.ok) return r; rates[s] = r.value; }
  const countries: Record<string, CountryRule> = {};
  const rc = isObj(raw.countries) ? raw.countries : base.countries;
  for (const [code, v] of Object.entries(rc)) {
    const k = code.toUpperCase();
    if (!/^[A-Z]{2}$/.test(k) || k === "GB" || !isObj(v)) return { ok: false, error: `Invalid destination ${code}.` };
    const status = v.status === "enabled" || v.status === "blocked" ? v.status : "unverified";
    const zone = typeof v.zone === "string" && v.zone.trim() ? v.zone.trim().slice(0, 40) : null;
    const verifiedOn = typeof v.verifiedOn === "string" && ISO_DATE.test(v.verifiedOn) ? v.verifiedOn : null;
    const rule: CountryRule = { name: String(v.name ?? k).slice(0, 60), zone, standard: v.standard !== false, tracked: v.tracked !== false, status, dutiesNote: String(v.dutiesNote ?? "").slice(0, 600), restriction: String(v.restriction ?? "").slice(0, 600), verifiedOn };
    if (status === "enabled") {
      if (!zone) return { ok: false, error: `${rule.name}: set the Royal Mail zone before enabling.` };
      if (!verifiedOn) return { ok: false, error: `${rule.name}: record the date its customs and restriction rules were checked.` };
      if (!rule.dutiesNote.trim()) return { ok: false, error: `${rule.name}: write the duties and taxes note the customer will see.` };
      if (!(rule.standard && rates.standard[zone]) && !(rule.tracked && rates.tracked[zone])) return { ok: false, error: `${rule.name}: no postage rates exist for zone "${zone}" on a service offered there.` };
    }
    countries[k] = rule;
  }
  const sources: RateSource[] = [];
  for (const s of Array.isArray(raw.sources) ? raw.sources : base.sources) {
    if (!isObj(s) || !(["standard", "tracked", "zones", "customs"] as string[]).includes(String(s.service))) return { ok: false, error: "Invalid rate source." };
    const url = String(s.url ?? "");
    if (!/^https:\/\//.test(url) || url.length > 300) return { ok: false, error: "A rate source must be an https link." };
    const d = (x: unknown) => (typeof x === "string" && ISO_DATE.test(x) ? x : null);
    sources.push({ service: s.service as RateSource["service"], url, priceListDate: d(s.priceListDate), reviewedOn: d(s.reviewedOn), note: String(s.note ?? "").slice(0, 400) });
  }
  const enabled = raw.enabled === true;
  if (enabled && pw === null) return { ok: false, error: "Weigh the packaging and enter its weight before switching international delivery on." };
  return { ok: true, value: { enabled, handlingGBP: handling, roundUpToPound: raw.roundUpToPound !== false, packagingWeightG: pw, rates, countries, sources } };
}

export function mergeIntl(stored: unknown): IntlConfig {
  if (!isObj(stored)) return defaultIntlConfig();
  const r = parseIntlConfig(stored);
  return r.ok ? r.value : defaultIntlConfig();
}

/** Destinations a customer may choose: master switch on, status enabled, a zone and a rate on at least one service. */
export function offeredCountries(cfg: IntlConfig): { code: string; name: string; services: Service[] }[] {
  if (!cfg.enabled) return [];
  const out: { code: string; name: string; services: Service[] }[] = [];
  for (const [code, r] of Object.entries(cfg.countries)) {
    if (r.status !== "enabled" || !r.zone) continue;
    const services = SERVICES.filter((s) => r[s] && cfg.rates[s][r.zone as string]);
    if (services.length) out.push({ code, name: r.name, services });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Customer price in pence: postage + handling, rounded up to the next whole pound when the rule is on. */
export function customerPence(postageGBP: number, handlingGBP: number, roundUp: boolean) {
  const total = pence(postageGBP) + pence(handlingGBP);
  return roundUp ? Math.ceil(total / 100) * 100 : total;
}

export type QuoteError = "disabled" | "country_unavailable" | "no_weight" | "overweight" | "no_rate" | "service_unavailable";
export type Quote =
  | { ok: true; service: Service; label: string; country: string; zone: string; weightG: number; bandMaxG: number; postagePence: number; amountPence: number; dutiesNote: string }
  | { ok: false; error: QuoteError; message: string };

const MSG: Record<QuoteError, string> = {
  disabled: "International delivery is not available yet.",
  country_unavailable: "We do not deliver to that destination yet.",
  no_weight: "We cannot price delivery for this bag abroad yet. Please email support@yaqeencollective.com and we will quote it.",
  overweight: "This order is over 2kg, so it needs a different service. Please email support@yaqeencollective.com for a quotation.",
  no_rate: "We cannot price delivery to that destination yet.",
  service_unavailable: "That delivery service is not available for this destination.",
};
const fail = (error: QuoteError): Quote => ({ ok: false, error, message: MSG[error] });

/** Total packed weight, or null if any item has no recorded weight or packaging was not weighed. Never estimated. */
export function packedWeightG(cfg: IntlConfig, items: { weightG: number | null | undefined; quantity: number }[]): number | null {
  if (cfg.packagingWeightG === null || !items.length) return null;
  let total = cfg.packagingWeightG;
  for (const i of items) {
    if (typeof i.weightG !== "number" || !Number.isInteger(i.weightG) || i.weightG <= 0) return null;
    total += i.weightG * i.quantity;
  }
  return total;
}

export function quoteInternational(cfg: IntlConfig, countryRaw: string, service: Service, weightG: number | null): Quote {
  if (!cfg.enabled) return fail("disabled");
  const country = String(countryRaw).toUpperCase();
  const rule = cfg.countries[country];
  if (!rule || rule.status !== "enabled" || !rule.zone) return fail("country_unavailable");
  if (!rule[service]) return fail("service_unavailable");
  if (weightG === null) return fail("no_weight");
  if (weightG > MAX_PARCEL_G) return fail("overweight");
  const bands = cfg.rates[service][rule.zone];
  if (!bands?.length) return fail("no_rate");
  const band = bands.find((b) => weightG <= b.maxG);
  if (!band) return fail("overweight");
  return { ok: true, service, label: SERVICE_LABEL[service], country, zone: rule.zone, weightG, bandMaxG: band.maxG, postagePence: pence(band.priceGBP), amountPence: customerPence(band.priceGBP, cfg.handlingGBP, cfg.roundUpToPound), dutiesNote: rule.dutiesNote };
}

/** Every offered service for a destination and weight (the bag shows these before payment). */
export function quoteAll(cfg: IntlConfig, country: string, weightG: number | null): Quote[] {
  return SERVICES.map((s) => quoteInternational(cfg, country, s, weightG));
}

/** Paste-friendly rate editor format: one band per line, "Zone name, up to grams, price in pounds". */
export function ratesToText(t: RateTable): string {
  return Object.entries(t).flatMap(([z, bands]) => bands.map((b) => `${z}, ${b.maxG}, ${b.priceGBP.toFixed(2)}`)).join("\n");
}
export function textToRates(text: string): { ok: true; value: RateTable } | { ok: false; error: string } {
  const out: Record<string, Band[]> = {};
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length !== 3) return { ok: false, error: `Line ${i + 1}: use "Zone name, grams, price" (for example Europe, 100, 3.45).` };
    const maxG = Number(parts[1]), price = Number(parts[2].replace(/^£/, ""));
    if (!Number.isFinite(maxG) || !Number.isFinite(price)) return { ok: false, error: `Line ${i + 1}: grams and price must be numbers.` };
    (out[parts[0]] ??= []).push({ maxG, priceGBP: price });
  }
  for (const b of Object.values(out)) b.sort((x, y) => x.maxG - y.maxG);
  return parseRates(out);
}

/** Extra policy sections shown only while at least one destination is offered. Wording is the founder's to approve (see FOUNDER checklist). */
export function intlPolicySections(slug: string, offered: { name: string; dutiesNote: string }[]): { h?: string; p: string[] }[] {
  if (!offered.length) return [];
  if (slug === "shipping") {
    return [
      { h: "Delivery outside the UK", p: [
        `We currently deliver to: ${offered.map((o) => o.name).join(", ")}.`,
        "Your exact delivery price is shown in your bag before you pay. It depends on the destination and the packed weight of your order, and is sent by Royal Mail International Standard, or International Tracked if you choose it. Orders over 2kg cannot be priced online: email support@yaqeencollective.com for a quotation.",
        "Delivery abroad is not guaranteed by date. Royal Mail's own published delivery information for your country applies.",
      ] },
      { h: "Customs, duties and taxes", p: [
        "Parcels sent abroad may be subject to import duties, import VAT or sales tax, and handling fees charged by the destination country or the delivery carrier. These are not included in our price and are payable by the recipient unless the checkout says otherwise. Please check your local rules before ordering.",
        ...offered.filter((o) => o.dutiesNote.trim()).map((o) => `${o.name}: ${o.dutiesNote.trim()}`),
        "Some items and destinations are restricted. If we cannot lawfully send an order, we will cancel it and refund you in full.",
      ] },
    ];
  }
  if (slug === "returns") {
    return [{ h: "Orders delivered outside the UK", p: [
      "The same 14-day returns policy applies. Return postage, and any customs charges on the way back, are your responsibility unless the item is faulty or incorrect.",
      "Import duties, taxes and fees collected by the destination country or carrier are set by them and are not refunded by us. We refund the price of the items and, where the order is cancelled before dispatch or the item was faulty or incorrect, the delivery charge.",
    ] }];
  }
  return [];
}
