/**
 * Waitlist campaigns (Winter Drop first, gift box later): configuration, validation, demand forecast, early-access tokens, export and
 * the invitation draft. Pure and unit-tested. No network, no database, no email: sending is never done here.
 */
import { createHash, randomBytes } from "node:crypto";
import data from "../../data/campaigns.json";
import { EMAIL_RE } from "./newsletter";
import { parseRefCode } from "./referral";

export const STATES = ["coming_soon", "register_interest", "preorder_open", "exclusive_preorder", "public"] as const;
export type State = (typeof STATES)[number];
export const STATE_LABEL: Record<State, string> = { coming_soon: "Coming soon", register_interest: "Register interest", preorder_open: "Paid pre-orders (test mode only)", exclusive_preorder: "Exclusive pre-orders", public: "Public purchasing" };
export type Campaign = {
  key: string; title: string; kind: "product" | "gift_box"; productHandle: string | null;
  public: boolean; registrationOpen: boolean; redemptionEnabled: boolean;
  state: State;
  /** PRIVATE (founder dashboard only, never rendered publicly): introductory and standard prices in pence, null until the founder sets them. */
  /** Three provisional tiers, all editable in the dashboard: pre-order (pay upfront, lowest), waitlist early access, general release. */
  preorderPence?: number | null; earlyAccessPence?: number | null; standardPence?: number | null;
  /** When true the public page shows the tier prices. Off until the founder approves publishing them. */
  showPrices?: boolean;
  /** Free-registration reward: a personal single-use code worth `registrantDiscountPence` off the STANDARD price only. On by default, switched off only by the founder. */
  registrantDiscountEnabled?: boolean; registrantDiscountPence?: number;
  startsAt: string | null; endsAt: string | null; earlyAccessDays: number; allocationUnits: number | null; perCustomerLimit: number;
  /** A countdown is shown only when the date is genuinely confirmed. */
  countdownAt: string | null; datesConfirmed: boolean;
  colours?: string[]; sizes?: string[];
  retentionMonths: number; images: { src: string; alt: string; concept?: boolean; colour?: string; view?: string }[];
  /** Days a private early access link stays valid. */
  inviteValidDays: number;
};
const file = data as unknown as { consent: { version: string; text: string }; privacy: { version: string; approved: boolean }; campaigns: Record<string, Record<string, unknown>> };
export const CONSENT = file.consent;
export const PRIVACY = file.privacy;
const raw = file.campaigns;
export const campaignKeys = Object.keys(raw);
function build(key: string, o: Record<string, unknown>): Campaign {
  const r = o as Partial<Campaign> & { earlyAccessDays?: number };
  return { preorderPence: null, earlyAccessPence: null, standardPence: null, ...(r as object), key, state: (STATES as readonly string[]).includes(String(r.state)) ? (r.state as State) : "coming_soon", inviteValidDays: r.earlyAccessDays ?? 7 } as Campaign;
}
/** Public-safe DEFAULTS from data/campaigns.json. Server code should use loadCampaign (campaign-config.ts), which layers the founder's private settings on top. */
export const getCampaign = (key: unknown): Campaign | null => (typeof key === "string" && Object.hasOwn(raw, key) ? build(key, raw[key]) : null);
export const dedupeKeyFor = (key: string) => `campaign:${key}`;

/** Personal registrant discount codes: WINTER-XXXXX-XXXXX (40 random bits, uppercase letters and digits without look-alikes). Never guessable in practice and rate limited at checkout. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const DISCOUNT_CODE_RE = /^WINTER-[A-Z0-9]{5}-[A-Z0-9]{5}$/;
export const newDiscountCode = () => { const b = randomBytes(10); const g = (o: number) => Array.from({ length: 5 }, (_, i) => CODE_ALPHABET[b[o + i] % CODE_ALPHABET.length]).join(""); return `WINTER-${g(0)}-${g(5)}`; };
export const normaliseDiscountCode = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase().replace(/\s+/g, "") : "");
export const DISCOUNT_DEFAULT_PENCE = 500;
/** Whether registrants earn a code right now, and how much it is worth (default on, £5). */
export const registrantDiscount = (c: Pick<Campaign, "registrantDiscountEnabled" | "registrantDiscountPence">) => ({ enabled: c.registrantDiscountEnabled !== false, pence: c.registrantDiscountPence ?? DISCOUNT_DEFAULT_PENCE });
export const DISCOUNT_MESSAGES = {
  invalid: "That code is not valid.",
  off: "Registration codes are not active at the moment.",
  preorder: "Registration codes cannot be combined with pre-order pricing. Your code takes £5 off the standard price once the collection is on general sale.",
  not_for_basket: "That code is for one Winter Collection djellaba.",
  used: "That code has already been used.",
  in_progress: "That code is being used in another checkout. Please try again in a few minutes.",
} as const;

/** Whether the public page may be seen: only when the founder made the campaign public. Non-production previews can see it for testing. */
export const campaignVisible = (c: Campaign | null, env: Record<string, string | undefined> = process.env) => Boolean(c && (c.public || env.VERCEL_ENV !== "production"));
/** Can the registration form take entries in this state? (The customer-data switch is checked separately.) */
export const acceptsRegistration = (c: Campaign) => c.registrationOpen && (c.state === "register_interest" || c.state === "preorder_open" || c.state === "public");   // free registration stays open beside paid pre-orders: the secondary option for people not ready to commit
/** Early access purchases need the state AND the founder's separate switch AND a link (plus live Stripe and counted stock, checked at checkout). */
export const redemptionOpen = (c: Campaign) => c.redemptionEnabled && c.state === "exclusive_preorder";
export const countdownFor = (c: Campaign) => (c.datesConfirmed && c.countdownAt ? c.countdownAt : null);

// ── registration ────────────────────────────────────────────────────────────────────────────────────────────
export type Registration = {
  campaign: string; email: string; firstName: string | null; heightCm: number | null; size: string; colour: string; secondColour: string | null;
  consent: boolean; consentVersion: string | null; consentText: string | null; source: string; utm: Record<string, string>; refCode: string | null; dedupeKey: string; retentionUntil: string;
};
export type RegResult = { ok: true; record: Registration } | { ok: false; error: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/,/g, ".")) : NaN);
export const feetInchesToCm = (ft: number, inch: number) => Math.round((ft * 12 + inch) * 2.54);
const NAME_RE = /^[\p{L}][\p{L}\p{M}' .-]{0,39}$/u;
const SOURCES = ["winter-drop", "winter", "instagram", "tiktok", "whatsapp", "creator", "referral", "email", "qr", "other"] as const;

const utmClean = (v: unknown) => clean(v, 60).replace(/[^A-Za-z0-9 _.-]/g, "");
export function parseUtm(b: unknown): Record<string, string> {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>; const out: Record<string, string> = {};
  for (const k of ["source", "medium", "campaign", "content", "term"]) { const v = utmClean(o[k]); if (v) out[k] = v; }
  return out;
}
export const addMonths = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

export function validateRegistration(body: unknown, c: Campaign, today: string): RegResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (c.kind !== "product") return { ok: false, error: "This waiting list is not open yet." };
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  // First name is optional. Height is not collected at registration for now (supplier measurements and height-based sizing come later).
  const rawName = clean(b.firstName, 40);
  if (rawName && !NAME_RE.test(rawName)) return { ok: false, error: "That name contains characters we cannot accept. You can leave it blank." };
  const firstName = rawName || null; const heightCm: number | null = null;
  const size = (c.sizes ?? []).find((s) => s.toLowerCase() === clean(b.size, 10).toLowerCase());
  if (!size) return { ok: false, error: "Please choose your usual clothing size." };
  const colour = (c.colours ?? []).find((s) => s.toLowerCase() === clean(b.colour, 30).toLowerCase());
  if (!colour) return { ok: false, error: "Please choose a colour." };
  let secondColour: string | null = null;
  const second = clean(b.secondColour, 30);
  if (second) { secondColour = (c.colours ?? []).find((s) => s.toLowerCase() === second.toLowerCase()) ?? null; if (!secondColour) return { ok: false, error: "Please choose a second colour from the list, or leave it blank." }; if (secondColour === colour) secondColour = null; }
  const source = (SOURCES as readonly string[]).includes(String(b.source)) ? String(b.source) : "other";
  const consent = b.consent === true;
  return { ok: true, record: { campaign: c.key, email, firstName, heightCm, size, colour, secondColour, consent, consentVersion: consent ? CONSENT.version : null, consentText: consent ? CONSENT.text : null, source, utm: parseUtm(b.utm), refCode: parseRefCode(b.ref), dedupeKey: dedupeKeyFor(c.key), retentionUntil: addMonths(today, c.retentionMonths) } };
}

// ── early-access tokens ─────────────────────────────────────────────────────────────────────────────────────
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export function newToken(): { token: string; hash: string } { const token = randomBytes(32).toString("base64url"); return { token, hash: hashToken(token) }; }
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export type EntryForRedeem = { id: string; email: string; status: string; campaign: string | null; redeem_expires_at: string | null; redeemed_at: string | null; redeem_started_at: string | null };
export type RedeemReason = "disabled" | "expired" | "used" | "in_progress" | "inactive" | "sold_out" | "not_started" | "ended";
export type Redeem = { ok: true } | { ok: false; reason: RedeemReason };
/** Whether a link may be used to start a purchase. The caller must ALSO have verified live Stripe, counted stock and the data switch. */
export function canRedeem(e: EntryForRedeem, c: Campaign, now: Date, holdMinutes = 45): Redeem {
  if (!redemptionOpen(c)) return { ok: false, reason: "disabled" };
  if (c.startsAt && now.getTime() < Date.parse(c.startsAt)) return { ok: false, reason: "not_started" };
  if (c.endsAt && now.getTime() > Date.parse(c.endsAt)) return { ok: false, reason: "ended" };
  if (e.redeemed_at || e.status === "converted") return { ok: false, reason: "used" };
  if (e.status !== "active" && e.status !== "notified") return { ok: false, reason: "inactive" };
  if (!e.redeem_expires_at || Date.parse(e.redeem_expires_at) < now.getTime()) return { ok: false, reason: "expired" };
  if (e.redeem_started_at && now.getTime() - Date.parse(e.redeem_started_at) < holdMinutes * 60_000) return { ok: false, reason: "in_progress" };
  return { ok: true };
}

// ── demand forecast ─────────────────────────────────────────────────────────────────────────────────────────
export type Intent = "definite" | "maybe" | "wait";
export type Row = { purchase_intent?: Intent | null; colour: string | null; size: string | null; height_cm: number | null; source: string | null; utm: Record<string, string> | null; ref_code: string | null; consent: boolean; status: string; email: string };
export const heightBand = (cm: number | null) => (cm === null ? "unknown" : cm < 165 ? "under 165 cm" : cm < 175 ? "165 to 174 cm" : cm < 185 ? "175 to 184 cm" : "185 cm and over");
const tally = (xs: (string | null | undefined)[]) => { const m: Record<string, number> = {}; for (const x of xs) { const k = x || "unknown"; m[k] = (m[k] ?? 0) + 1; } return m; };
export function forecast(rows: Row[], c: Campaign, scenarios = [20, 30, 40]) {
  const live = rows.filter((r) => r.status !== "removed" && r.status !== "unsubscribed");
  const colours = c.colours ?? [], sizes = c.sizes ?? [];
  const grid: Record<string, Record<string, number>> = {}; for (const col of colours) grid[col] = Object.fromEntries(sizes.map((s) => [s, 0]));
  for (const r of live) if (r.colour && r.size && grid[r.colour]) grid[r.colour][r.size] = (grid[r.colour][r.size] ?? 0) + 1;
  const need = (pct: number) => Object.fromEntries(colours.map((col) => [col, Object.fromEntries(sizes.map((s) => [s, Math.ceil(((grid[col]?.[s] ?? 0) * pct) / 100)]))]));
  return {
    registrations: rows.length, unique: new Set(live.map((r) => r.email)).size, withMarketingConsent: live.filter((r) => r.consent).length,
    byColour: tally(live.map((r) => r.colour)), bySize: tally(live.map((r) => r.size)), byHeight: tally(live.map((r) => heightBand(r.height_cm))),
    bySource: tally(live.map((r) => r.source)), byUtmCampaign: tally(live.map((r) => r.utm?.campaign)), byReferral: tally(live.map((r) => r.ref_code)),
    grid,
    /** Optional answer to "would you secure yours before general release?". Interest is not a purchase: paid pre-orders and confirmed sales come from orders, never from here. */
    intent: { definite: live.filter((r) => r.purchase_intent === "definite").length, maybe: live.filter((r) => r.purchase_intent === "maybe").length, wait: live.filter((r) => r.purchase_intent === "wait").length, unanswered: live.filter((r) => !r.purchase_intent).length },
    strongGrid: (() => { const g: Record<string, Record<string, number>> = {}; for (const col of colours) g[col] = Object.fromEntries(sizes.map((x) => [x, 0])); for (const r of live) if (r.purchase_intent === "definite" && r.colour && r.size && g[r.colour]) g[r.colour][r.size]++; return g; })(),
    /** Scenarios, NOT predictions: units to buy if this share of registrants buy, rounded up per colour and size. */
    scenarios: scenarios.map((pct) => ({ pct, units: need(pct), total: Object.values(need(pct)).reduce((a, m) => a + Object.values(m as Record<string, number>).reduce((x, y) => x + y, 0), 0) })),
  };
}

/**
 * Recommended supplier order quantities. A PLANNING aid, not a forecast: registrations x an assumed conversion share, plus a safety buffer, rounded up per
 * colour and size. A registration is not a sale, so the founder chooses the conversion share. `unitCostPence` is optional and never invented: with it
 * the plan shows the cost and flags a budget overrun; without it only quantities are shown. `moq` raises a colour's total to the supplier minimum.
 */
export function supplierPlan(f: Pick<ReturnType<typeof forecast>, "grid"> & { strongGrid?: Record<string, Record<string, number>> }, o: { conversionPct: number; bufferPct?: number; moqPerColour?: number | null; unitCostPence?: number | null; budgetPence?: number | null }) {
  const conv = Math.min(100, Math.max(0, o.conversionPct)), buf = Math.min(50, Math.max(0, o.bufferPct ?? 10)), moq = o.moqPerColour && o.moqPerColour > 0 ? Math.floor(o.moqPerColour) : 0;
  const lines: { colour: string; size: string; registrations: number; units: number }[] = []; const perColour: Record<string, number> = {};
  for (const [colour, sizes] of Object.entries(f.grid)) {
    const rows = Object.entries(sizes).map(([size, n]) => ({ colour, size, registrations: n, units: n > 0 ? Math.ceil((n * conv * (1 + buf / 100)) / 100) : 0 }));
    let total = rows.reduce((a, r) => a + r.units, 0);
    // raise to the supplier minimum by topping up the sizes with the most demand first
    const order = [...rows].sort((a, b) => b.registrations - a.registrations);
    for (let i = 0; total > 0 && total < moq && order.length; i = (i + 1) % order.length) { order[i].units++; total++; }
    perColour[colour] = total; lines.push(...rows);
  }
  const units = lines.reduce((a, r) => a + r.units, 0);
  const cost = o.unitCostPence && o.unitCostPence > 0 ? units * Math.round(o.unitCostPence) : null;
  // The firmest floor: people who said "yes, definitely" (counted one for one, no buffer). A floor to compare with, not an instruction to buy.
  const strongUnits = f.strongGrid ? Object.values(f.strongGrid).reduce((a, m) => a + Object.values(m).reduce((x, y) => x + y, 0), 0) : null;
  return { conversionPct: conv, bufferPct: buf, strongUnits, lines, perColour, units, costPence: cost, withinBudget: cost === null || !o.budgetPence ? null : cost <= o.budgetPence };
}

// ── export and draft ────────────────────────────────────────────────────────────────────────────────────────
export const cell = (v: unknown) => { let s = v === null || v === undefined ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export function planningCsv(f: ReturnType<typeof forecast>, c: Campaign) {
  const lines = [["Colour", "Size", "Registrations", ...f.scenarios.map((s) => `Units at ${s.pct}% buying`)].map(cell).join(",")];
  for (const col of c.colours ?? []) for (const s of c.sizes ?? []) lines.push([col, s, f.grid[col][s], ...f.scenarios.map((x) => (x.units as Record<string, Record<string, number>>)[col][s])].map(cell).join(","));
  return lines.join("\n") + "\n";
}
export function entriesCsv(rows: Record<string, unknown>[]) {
  const cols = ["created_at", "first_name", "email", "height_cm", "size", "colour", "second_colour", "consent", "consent_version", "status", "source", "ref_code", "retention_until"];
  return [cols.map(cell).join(","), ...rows.map((r) => cols.map((k) => cell(r[k])).join(","))].join("\n") + "\n";
}
export const OPT_OUT = "If you would rather not hear from us, reply STOP and we will not contact you again.";
/** Personalised email for the founder to approve. No price figure is ever written here (prices are not final until the founder approves them). The private link is included only when early access purchases are genuinely open. */
export function inviteDraft(e: { first_name: string | null; colour: string | null; size: string | null; height_cm: number | null }, c: Campaign, link: string | null, unsubscribeLink: string | null = null) {
  const mine = [e.colour, e.size && `size ${e.size}`].filter(Boolean).join(", ");
  const body = [
    e.first_name ? `Assalamu alaikum ${e.first_name},` : "Assalamu alaikum,", "",
    `Thank you for registering your interest in the ${c.title}${mine ? ` (you told us: ${mine})` : ""}.`,
    link ? `You asked to hear first, so here is your private early access link, with your exclusive introductory pricing. It is for you alone, works once and expires on a set date: ${link}` : `We do not have a purchase date yet. When we do, we will email you a private link. Registering was free and does not reserve stock.`,
    "", "Kind regards,", "Yaqeen Collective", "", OPT_OUT, ...(unsubscribeLink ? [`Or unsubscribe here: ${unsubscribeLink}`] : []),
  ].join("\n");
  return { subject: link ? `Your early access to the ${c.title}` : `An update on the ${c.title}`, body };
}

/** An early-access purchase is `limit` units (default 1) of the campaign product (any colour or size the catalogue offers). Pure. */
export function earlyAccessLineOk(lines: { variantId: string; quantity: number }[], products: { handle: string; variants: { id: string }[] }[], handle: string | null, limit = 1): boolean {
  if (!handle || lines.length !== 1 || lines[0].quantity < 1 || lines[0].quantity > limit) return false;
  const p = products.find((x) => x.handle === handle);
  return Boolean(p && p.variants.some((v) => v.id === lines[0].variantId));
}
export const REDEEM_MESSAGES: Record<RedeemReason, string> = {
  disabled: "Early access purchases are not open yet. We will email you when they are.",
  expired: "This link has expired. Please reply to our email and we will help.",
  used: "This link has already been used.",
  in_progress: "A purchase from this link is already in progress. Please finish it or wait a few minutes.",
  inactive: "This link is no longer active.",
  sold_out: "Early access allocation has been fully claimed.",
  not_started: "Early access has not started yet.",
  ended: "Early access has ended.",
};
/** Is the early access allocation used up? `claimed` = redeemed plus purchases currently in progress. */
export const allocationLeft = (c: Campaign, claimed: number) => c.allocationUnits === null || claimed < c.allocationUnits;

// ── the founder's private settings (stored in site_content key config.campaigns; the dashboard edits them, no deployment) ──
export type CampaignSettings = Partial<Pick<Campaign, "state" | "public" | "registrationOpen" | "redemptionEnabled" | "showPrices" | "preorderPence" | "earlyAccessPence" | "standardPence" | "registrantDiscountEnabled" | "registrantDiscountPence" | "startsAt" | "endsAt" | "earlyAccessDays" | "allocationUnits" | "perCustomerLimit" | "countdownAt" | "datesConfirmed" | "retentionMonths">>;
const iso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const pence = (v: unknown, max = 100000) => { if (v === null || v === undefined || v === "") return null; const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= max ? n : NaN; };
const posInt = (v: unknown, max: number) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= max ? n : NaN; };
export function parseCampaignSettings(raw: unknown): { ok: true; value: Record<string, CampaignSettings> } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Invalid campaign settings." };
  const out: Record<string, CampaignSettings> = {};
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    const base = getCampaign(key); if (!base || !v || typeof v !== "object") return { ok: false, error: `Unknown campaign ${key}.` };
    const o = v as Record<string, unknown>; const s: CampaignSettings = {};
    if (o.state !== undefined) { if (!(STATES as readonly string[]).includes(String(o.state))) return { ok: false, error: "Choose a launch state." }; s.state = o.state as State; }
    for (const k of ["public", "registrationOpen", "redemptionEnabled", "datesConfirmed", "showPrices", "registrantDiscountEnabled"] as const) if (o[k] !== undefined) s[k] = o[k] === true;
    for (const k of ["preorderPence", "earlyAccessPence", "standardPence"] as const) if (o[k] !== undefined) { const n = pence(o[k]); if (Number.isNaN(n)) return { ok: false, error: "Prices are whole pence from 0 to £1,000." }; s[k] = n; }
    if (o.registrantDiscountPence !== undefined) { const n = Number(o.registrantDiscountPence); if (!Number.isInteger(n) || n < 100 || n > 5000) return { ok: false, error: "The registration discount is £1 to £50." }; s.registrantDiscountPence = n; }
    for (const k of ["startsAt", "endsAt", "countdownAt"] as const) if (o[k] !== undefined) { if (o[k] === null || o[k] === "") s[k] = null; else { const d = iso(o[k]); if (!d) return { ok: false, error: "Dates must be valid (YYYY-MM-DD or a full timestamp)." }; s[k] = d; } }
    if (o.earlyAccessDays !== undefined) { const n = posInt(o.earlyAccessDays, 60); if (Number.isNaN(n)) return { ok: false, error: "Early access lasts 1 to 60 days." }; s.earlyAccessDays = n; }
    if (o.perCustomerLimit !== undefined) { const n = posInt(o.perCustomerLimit, 5); if (Number.isNaN(n)) return { ok: false, error: "Per-customer limit is 1 to 5." }; s.perCustomerLimit = n; }
    if (o.allocationUnits !== undefined) { if (o.allocationUnits === null || o.allocationUnits === "") s.allocationUnits = null; else { const n = posInt(o.allocationUnits, 10000); if (Number.isNaN(n)) return { ok: false, error: "Allocation is a whole number of units, or empty for no limit." }; s.allocationUnits = n; } }
    if (o.retentionMonths !== undefined) { const n = posInt(o.retentionMonths, 60); if (Number.isNaN(n)) return { ok: false, error: "Retention is 1 to 60 months." }; s.retentionMonths = n; }
    // Safety rails: early access purchases can never be switched on for a campaign that is not in the pre-order state, and a gift box campaign cannot take registrations here.
    const merged = { ...base, ...s };
    if (s.redemptionEnabled === true && merged.state !== "exclusive_preorder" && merged.state !== "preorder_open") return { ok: false, error: "Purchases can only be on in a pre-order state." };
    if (merged.state === "preorder_open" && merged.redemptionEnabled && (!merged.preorderPence)) return { ok: false, error: "Set the pre-order price before opening paid pre-orders." };
    if (merged.state === "exclusive_preorder" && merged.redemptionEnabled && !merged.earlyAccessPence) return { ok: false, error: "Set the introductory price before opening early access purchases." };
    if (merged.kind === "gift_box" && (merged.registrationOpen || merged.redemptionEnabled || merged.public) && s.public !== false) { /* allowed to be configured later; the gift box page does not exist yet */ }
    { const t = [merged.preorderPence, merged.earlyAccessPence, merged.standardPence]; const set = t.filter((x): x is number => typeof x === "number"); if (set.some((x, i) => i > 0 && x < set[i - 1])) return { ok: false, error: "Prices should rise from the pre-order price to early access to general release." }; }
    if (merged.startsAt && merged.endsAt && Date.parse(merged.endsAt) <= Date.parse(merged.startsAt)) return { ok: false, error: "The end must be after the start." };
    out[key] = s;
  }
  return { ok: true, value: out };
}
export function applySettings(base: Campaign, s: CampaignSettings | undefined): Campaign {
  if (!s) return base;
  const m = { ...base, ...s } as Campaign;
  m.inviteValidDays = m.earlyAccessDays;
  // Defence in depth: never trust a stored combination that would open purchases outside the pre-order state.
  if (m.redemptionEnabled && m.state !== "exclusive_preorder" && m.state !== "preorder_open") m.redemptionEnabled = false;
  return m;
}

/** Early-access discount reporting for the founder: links issued, outstanding, expired, redeemed, and the exact saving versus the standard price. */
export function discountStats(
  rows: { invite_issued: boolean; redeem_expires_at: string | null; redeemed_at: string | null }[],
  c: { earlyAccessPence?: number | null; standardPence?: number | null },
  now: Date = new Date(),
) {
  let issued = 0, redeemed = 0, expired = 0, outstanding = 0;
  for (const r of rows) {
    if (!r.invite_issued) continue;
    issued++;
    if (r.redeemed_at) redeemed++;
    else if (r.redeem_expires_at && Date.parse(r.redeem_expires_at) < now.getTime()) expired++;
    else outstanding++;
  }
  const unitSaving = c.earlyAccessPence != null && c.standardPence != null ? Math.max(0, c.standardPence - c.earlyAccessPence) : null;
  return { issued, redeemed, expired, outstanding, unitSavingPence: unitSaving, totalSavingPence: unitSaving === null ? null : unitSaving * redeemed, stacking: "never" as const };
}
