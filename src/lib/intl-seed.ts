/**
 * Royal Mail online small-parcel rates and country mappings as supplied by the founder (source review date 20 Dec 2026; NOT the tariff
 * effective date). These are the shipped defaults; the dashboard stores an override. They exclude customs, duties and processing charges.
 * A mapping is a tariff zone, not confirmation that a country is eligible: every destination stays OFF until approved.
 * Sources: royalmail.com/sending/international/international-standard, /international-tracked, /country-guides.
 */
export const REVIEWED_ON = "2026-12-20";

const STD_BANDS = [100, 250, 500, 750, 1000, 1250, 1500, 2000];
const STD: Record<string, number[]> = {
  "Europe Zone 1": [6.6, 6.6, 8.8, 10.25, 10.95, 11.8, 11.8, 12.0],
  "Europe Zone 2": [7.2, 7.2, 9.7, 11.35, 12.1, 12.45, 12.45, 13.15],
  "Europe Zone 3": [7.95, 7.95, 10.95, 13.1, 15.15, 16.75, 17.95, 18.45],
  "World Zone 1": [9.7, 9.7, 15.75, 19.45, 23.0, 25.65, 28.0, 29.45],
  "World Zone 2": [10.8, 10.8, 17.75, 21.85, 26.2, 30.2, 34.25, 36.45],
  "World Zone 3": [13.5, 13.5, 19.4, 22.9, 26.3, 30.75, 34.95, 36.5],
};
const TRK_BANDS = [250, 500, 750, 1000, 1250, 1500, 2000];
const TRK: Record<string, number[]> = {
  France: [9.9, 10.85, 11.1, 11.15, 11.15, 11.15, 11.15],
  Germany: [8.15, 9.4, 9.95, 9.95, 9.95, 9.95, 9.95],
  Ireland: [8.8, 8.8, 8.8, 8.8, 10.3, 10.3, 10.3],
  "Denmark / Rest of Europe Zone 1": [8.95, 10.05, 10.7, 10.95, 11.8, 11.8, 12.0],
  "Italy / Belgium / Sweden": [9.65, 10.6, 11.15, 11.9, 12.3, 12.3, 13.0],
  Netherlands: [9.2, 10.1, 10.65, 10.85, 11.25, 11.25, 11.9],
  Spain: [9.6, 10.2, 10.75, 11.4, 11.85, 11.85, 12.5],
  Poland: [9.85, 10.7, 11.3, 12.0, 12.45, 12.45, 13.15],
  Romania: [14.15, 15.0, 15.6, 16.3, 16.75, 16.75, 17.45],
  "Rest of Europe Zone 2": [9.85, 10.7, 11.45, 12.1, 12.45, 12.45, 13.15],
  Norway: [10.9, 12.5, 13.05, 14.05, 15.0, 15.6, 16.05],
  Switzerland: [11.95, 11.95, 12.25, 13.2, 13.75, 14.3, 14.55],
  Turkey: [11.65, 13.9, 14.5, 15.65, 16.75, 17.45, 17.95],
  "Rest of Europe Zone 3": [12.15, 14.4, 15.0, 16.15, 17.25, 17.95, 18.45],
  Canada: [14.44, 14.44, 17.01, 20.27, 22.95, 24.52, 24.52],
  Brazil: [12.3, 15.6, 19.2, 22.3, 25.15, 26.15, 28.05],
  China: [11.4, 13.15, 13.15, 13.15, 17.75, 17.75, 17.75],
  "Hong Kong": [11.55, 14.35, 17.15, 19.9, 22.4, 25.4, 27.25],
  India: [12.5, 15.8, 18.5, 21.45, 24.15, 25.1, 26.9],
  Japan: [12.45, 15.7, 18.5, 21.45, 24.15, 27.1, 29.1],
  "Pakistan / Rest of World Zone 1": [14.4, 18.15, 21.25, 24.65, 27.75, 28.85, 29.9],
  Thailand: [12.95, 15.7, 18.25, 20.1, 22.45, 24.8, 26.6],
  Australia: [12.35, 15.85, 18.4, 19.4, 25.1, 25.1, 25.1],
  "New Zealand": [15.3, 16.3, 20.25, 20.25, 27.2, 30.05, 32.05],
  "Rest of World Zone 2": [14.9, 19.15, 23.75, 27.9, 31.85, 34.9, 37.55],
  "USA / World Zone 3": [12.17, 14.25, 17.53, 17.53, 20.2, 20.2, 20.2],
};
const table = (bands: number[], rows: Record<string, number[]>) =>
  Object.fromEntries(Object.entries(rows).map(([zone, prices]) => [zone, bands.map((maxG, i) => ({ maxG, priceGBP: prices[i] }))]));
export const SEED_RATES = { standard: table(STD_BANDS, STD), tracked: table(TRK_BANDS, TRK) };

/** ISO code, name, Standard zone, Tracked group (null = Tracked not listed for it). */
export type SeedCountry = [code: string, name: string, standardZone: string, trackedZone: string | null];
const E1 = "Europe Zone 1", E2 = "Europe Zone 2", E3 = "Europe Zone 3", W1 = "World Zone 1", W2 = "World Zone 2", W3 = "World Zone 3";
const R1 = "Denmark / Rest of Europe Zone 1", R2 = "Rest of Europe Zone 2", R3 = "Rest of Europe Zone 3", RW1 = "Pakistan / Rest of World Zone 1", RW2 = "Rest of World Zone 2";
export const SEED_COUNTRIES: SeedCountry[] = [
  ["IE", "Ireland", E1, "Ireland"], ["FR", "France", E1, "France"], ["DE", "Germany", E1, "Germany"], ["DK", "Denmark", E1, R1], ["MC", "Monaco", E1, R1],
  ["AT", "Austria", E2, R2], ["BE", "Belgium", E2, "Italy / Belgium / Sweden"], ["BG", "Bulgaria", E2, R2], ["HR", "Croatia", E2, R2], ["CY", "Cyprus", E2, R2], ["CZ", "Czechia", E2, R2],
  ["EE", "Estonia", E2, R2], ["FI", "Finland", E2, R2], ["GR", "Greece", E2, R2], ["HU", "Hungary", E2, R2], ["IT", "Italy", E2, "Italy / Belgium / Sweden"], ["LV", "Latvia", E2, R2],
  ["LT", "Lithuania", E2, R2], ["LU", "Luxembourg", E2, R2], ["MT", "Malta", E2, R2], ["NL", "Netherlands", E2, "Netherlands"], ["PL", "Poland", E2, "Poland"], ["PT", "Portugal", E2, R2],
  ["RO", "Romania", E2, "Romania"], ["SK", "Slovakia", E2, R2], ["SI", "Slovenia", E2, R2], ["ES", "Spain", E2, "Spain"], ["SE", "Sweden", E2, "Italy / Belgium / Sweden"],
  ["AL", "Albania", E3, R3], ["AD", "Andorra", E3, R3], ["AM", "Armenia", E3, R3], ["AZ", "Azerbaijan", E3, R3], ["BA", "Bosnia and Herzegovina", E3, R3], ["FO", "Faroe Islands", E3, R3],
  ["GE", "Georgia", E3, R3], ["GI", "Gibraltar", E3, R3], ["GL", "Greenland", E3, R3], ["IS", "Iceland", E3, R3], ["KZ", "Kazakhstan", E3, R3], ["KG", "Kyrgyzstan", E3, R3],
  ["LI", "Liechtenstein", E3, R3], ["MD", "Moldova", E3, R3], ["ME", "Montenegro", E3, R3], ["MK", "North Macedonia", E3, R3], ["NO", "Norway", E3, "Norway"], ["SM", "San Marino", E3, R3],
  ["RS", "Serbia", E3, R3], ["CH", "Switzerland", E3, "Switzerland"], ["TJ", "Tajikistan", E3, R3], ["TR", "Turkey", E3, "Turkey"], ["TM", "Turkmenistan", E3, R3], ["UA", "Ukraine", E3, R3],
  ["UZ", "Uzbekistan", E3, R3], ["VA", "Vatican City", E3, R3],
  ["CA", "Canada", W1, "Canada"], ["SA", "Saudi Arabia", W1, RW1], ["AE", "United Arab Emirates", W1, RW1], ["QA", "Qatar", W1, RW1], ["KW", "Kuwait", W1, RW1], ["BH", "Bahrain", W1, RW1],
  ["OM", "Oman", W1, RW1], ["EG", "Egypt", W1, RW1], ["MA", "Morocco", W1, RW1], ["ZA", "South Africa", W1, RW1], ["PK", "Pakistan", W1, RW1], ["IN", "India", W1, "India"],
  ["BD", "Bangladesh", W1, RW1], ["MY", "Malaysia", W1, RW1], ["ID", "Indonesia", W1, RW1], ["JP", "Japan", W1, "Japan"], ["CN", "China", W1, "China"], ["HK", "Hong Kong", W1, "Hong Kong"],
  ["TH", "Thailand", W1, "Thailand"], ["BR", "Brazil", W1, "Brazil"],
  ["AU", "Australia", W2, "Australia"], ["NZ", "New Zealand", W2, "New Zealand"], ["SG", "Singapore", W2, RW2], ["MO", "Macao", W2, RW2], ["LA", "Laos", W2, RW2], ["FJ", "Fiji", W2, RW2], ["PG", "Papua New Guinea", W2, RW2],
  ["US", "United States", W3, "USA / World Zone 3"],
];
/** Not offered, whatever the tariff says: sanctions and postal suspensions. */
export const SEED_BLOCKED: [string, string, string][] = [
  ["RU", "Russia", "Not offered: sanctions and postal suspensions. Mapped to Europe Zone 3 on the tariff but never enabled."], ["BY", "Belarus", "Not offered: sanctions. Mapped to Europe Zone 3 on the tariff but never enabled."],
  ["IR", "Iran", "Not offered: sanctions."], ["KP", "North Korea", "Not offered: sanctions."], ["SY", "Syria", "Not offered: sanctions."], ["CU", "Cuba", "Not offered: restrictions."],
];
export const EU_MEMBERS = new Set(["IE", "FR", "DE", "DK", "AT", "BE", "BG", "HR", "CY", "CZ", "EE", "FI", "GR", "HU", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
