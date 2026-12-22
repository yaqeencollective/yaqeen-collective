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
import { EU_MEMBERS, REVIEWED_ON, SEED_BLOCKED, SEED_COUNTRIES, SEED_RATES } from "./intl-seed";

export const SERVICES = ["standard", "tracked"] as const;
export type Service = (typeof SERVICES)[number];
export const SERVICE_LABEL: Record<Service, string> = { standard: "Royal Mail International Standard", tracked: "Royal Mail International Tracked" };
export const MAX_PARCEL_G = 2000;

export type Band = { maxG: number; priceGBP: number };
/** zone name (free text, as the founder reads it on royalmail.com) -> bands, ascending by maxG. */
export type RateTable = Record<string, Band[]>;
/** ready = mapped and customer note drafted, awaiting the founder's final approval (NOT offered); unverified = rules not yet checked (not offered). */
export type CountryStatus = "enabled" | "ready" | "blocked" | "unverified";
export type CountryRule = {
  name: string;
  /** Royal Mail International Standard zone. */
  zone: string | null;
  /** Royal Mail International Tracked group (Tracked is priced per country or small group). null = use `zone`. */
  trackedZone?: string | null;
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

const rv = REVIEWED_ON;
const DEFAULT_SOURCES: RateSource[] = [
  { service: "standard", url: "https://www.royalmail.com/sending/international/international-standard", priceListDate: null, reviewedOn: rv, note: "Online postage by zone, bands to 2kg. Review date is when the rates were checked, not the tariff effective date. Prices exclude customs, duties and processing charges." },
  { service: "tracked", url: "https://www.royalmail.com/sending/international/international-tracked", priceListDate: null, reviewedOn: rv, note: "Online postage priced per country or small country group, bands to 2kg." },
  { service: "zones", url: "https://www.royalmail.com/sending/international/country-guides", priceListDate: null, reviewedOn: rv, note: "Zone per country. A zone is a tariff mapping, not confirmation that the country is eligible; territories (islands, overseas territories) are not mapped and need separate checks." },
  { service: "customs", url: "https://www.royalmail.com/europeantradeinsights", priceListDate: null, reviewedOn: null, note: "EU customs and VAT for parcels. Could not be read from the build environment; confirm before approving EU destinations." },
  { service: "customs", url: "https://www.royalmail.com/usapersonalupdates", priceListDate: null, reviewedOn: null, note: "US duties and prepaid customs charges. Not yet checked; the US stays disabled until this is." },
];

const GENERIC_NOTE = "Import duties, taxes and handling fees set by your country may be charged on delivery by customs or the carrier. They are not included in our price.";
const EU_NOTE = "Import VAT, customs duty (a fixed EUR 3 per category of goods on low-value parcels from 1 July 2026) and carrier handling fees may be charged on delivery by your country's customs or the carrier. They are not included in our price.";
const EU_INTERNAL = "EUR 3 duty confirmed from European Commission and Council announcements. A further handling fee is reported (amount and date unconfirmed) and Royal Mail's European trade insights page could not be read here: confirm, then approve.";
const UNCHECKED = "Mapped from the Royal Mail tariff (reviewed 20 Dec 2026). Customs rules and service availability for this country are not yet checked.";

export function defaultIntlConfig(): IntlConfig {
  const countries: Record<string, CountryRule> = {};
  for (const [code, name, zone, trackedZone] of SEED_COUNTRIES) {
    const eu = EU_MEMBERS.has(code);
    countries[code] = { name, zone, trackedZone, standard: true, tracked: trackedZone !== null, status: eu ? "ready" : "unverified", dutiesNote: eu ? EU_NOTE : GENERIC_NOTE, restriction: eu ? EU_INTERNAL : code === "US" ? "US duties and prepaid customs charges not yet checked (royalmail.com/usapersonalupdates). Keep disabled until they are." : UNCHECKED, verifiedOn: null };
  }
  for (const [code, name, why] of SEED_BLOCKED) countries[code] = { name, zone: null, trackedZone: null, standard: false, tracked: false, status: "blocked", dutiesNote: "", restriction: why, verifiedOn: null };
  return { enabled: false, handlingGBP: 1.5, roundUpToPound: true, packagingWeightG: null, rates: JSON.parse(JSON.stringify(SEED_RATES)), countries, sources: DEFAULT_SOURCES.map((x) => ({ ...x })) };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** The rate-table key for this country on a service: Tracked is priced per country group, Standard per zone. */
export const zoneFor = (r: CountryRule, service: Service): string | null => (service === "tracked" ? r.trackedZone || r.zone : r.zone);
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
    const status = v.status === "enabled" || v.status === "blocked" || v.status === "ready" ? v.status : "unverified";
    const zone = typeof v.zone === "string" && v.zone.trim() ? v.zone.trim().slice(0, 40) : null;
    const verifiedOn = typeof v.verifiedOn === "string" && ISO_DATE.test(v.verifiedOn) ? v.verifiedOn : null;
    const trackedZone = typeof v.trackedZone === "string" && v.trackedZone.trim() ? v.trackedZone.trim().slice(0, 40) : null;
    const rule: CountryRule = { name: String(v.name ?? k).slice(0, 60), zone, trackedZone, standard: v.standard !== false, tracked: v.tracked !== false, status, dutiesNote: String(v.dutiesNote ?? "").slice(0, 600), restriction: String(v.restriction ?? "").slice(0, 600), verifiedOn };
    if (status === "enabled") {
      if (!zone) return { ok: false, error: `${rule.name}: set the Royal Mail zone before enabling.` };
      if (!verifiedOn) return { ok: false, error: `${rule.name}: record the date its customs and restriction rules were checked.` };
      if (!rule.dutiesNote.trim()) return { ok: false, error: `${rule.name}: write the duties and taxes note the customer will see.` };
      if (!SERVICES.some((sv) => rule[sv] && rates[sv][zoneFor(rule, sv) as string])) return { ok: false, error: `${rule.name}: no postage rates exist for its zone on a service offered there.` };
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
    const services = SERVICES.filter((s) => r[s] && cfg.rates[s][zoneFor(r, s) as string]);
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
  const zoneKey = zoneFor(rule, service) as string;
  const bands = cfg.rates[service][zoneKey];
  if (!bands?.length) return fail("no_rate");
  const band = bands.find((b) => weightG <= b.maxG);
  if (!band) return fail("overweight");
  return { ok: true, service, label: SERVICE_LABEL[service], country, zone: zoneKey, weightG, bandMaxG: band.maxG, postagePence: pence(band.priceGBP), amountPence: customerPence(band.priceGBP, cfg.handlingGBP, cfg.roundUpToPound), dutiesNote: rule.dutiesNote };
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

/** Tracked is recommended when it costs the customer the same or less than Standard (or is the only service priced). */
export function recommendedService(quotes: Quote[]): Service | null {
  const ok = quotes.filter((q): q is Extract<Quote, { ok: true }> => q.ok);
  const std = ok.find((q) => q.service === "standard"), trk = ok.find((q) => q.service === "tracked");
  if (trk && (!std || trk.amountPence <= std.amountPence)) return "tracked";
  return std ? "standard" : null;
}
export const SERVICE_NOTE: Record<Service, string> = { standard: "Not tracked.", tracked: "Tracked." };
