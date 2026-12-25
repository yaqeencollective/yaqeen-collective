/**
 * Waitlist campaigns (Winter Drop first, gift box later): configuration, validation, demand forecast, early-access tokens, export and
 * the invitation draft. Pure and unit-tested. No network, no database, no email: sending is never done here.
 */
import { createHash, randomBytes } from "node:crypto";
import data from "../../data/campaigns.json";
import { EMAIL_RE } from "./newsletter";
import { parseRefCode } from "./referral";

export type Campaign = {
  key: string; title: string; kind: "product" | "gift_box"; productHandle: string | null;
  public: boolean; registrationOpen: boolean; redemptionEnabled: boolean;
  earlyAccessPence?: number; plannedStandardPence?: number; colours?: string[]; sizes?: string[];
  retentionMonths: number; inviteValidDays: number; images: { src: string; alt: string }[];
};
const raw = (data as { campaigns: Record<string, Omit<Campaign, "key">> }).campaigns;
export const campaignKeys = Object.keys(raw);
export const getCampaign = (key: unknown): Campaign | null => (typeof key === "string" && Object.hasOwn(raw, key) ? ({ key, ...raw[key] } as Campaign) : null);
export const dedupeKeyFor = (key: string) => `campaign:${key}`;

/** Whether the public page may be seen: only when the founder made the campaign public. Non-production previews can see it for testing. */
export const campaignVisible = (c: Campaign | null, env: Record<string, string | undefined> = process.env) => Boolean(c && (c.public || env.VERCEL_ENV !== "production"));

// ── registration ────────────────────────────────────────────────────────────────────────────────────────────
export type Registration = {
  campaign: string; email: string; firstName: string; heightCm: number; size: string; colour: string; chestCm: number | null; phone: string | null;
  consent: boolean; source: string; utm: Record<string, string>; refCode: string | null; dedupeKey: string; retentionUntil: string;
};
export type RegResult = { ok: true; record: Registration } | { ok: false; error: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/,/g, ".")) : NaN);
export const feetInchesToCm = (ft: number, inch: number) => Math.round((ft * 12 + inch) * 2.54);
const NAME_RE = /^[\p{L}][\p{L}\p{M}' .-]{0,39}$/u;
const SOURCES = ["winter-drop", "winter", "instagram", "tiktok", "creator", "referral", "email", "qr", "other"] as const;

/** Phone is optional. Digits, spaces, + ( ) - only; 7 to 15 digits; stored with no spaces. */
export function normalisePhone(v: unknown): string | null | "bad" {
  const s = clean(v, 30); if (!s) return null;
  if (!/^[+0-9 ()-]+$/.test(s)) return "bad";
  const digits = s.replace(/\D/g, ""); if (digits.length < 7 || digits.length > 15) return "bad";
  return (s.startsWith("+") ? "+" : "") + digits;
}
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
  const firstName = clean(b.firstName, 40);
  if (!NAME_RE.test(firstName)) return { ok: false, error: "Please enter your first name." };
  // Height: centimetres, or feet and inches.
  let heightCm = NaN;
  if (b.heightCm !== undefined && b.heightCm !== "" && b.heightCm !== null) heightCm = Math.round(num(b.heightCm));
  else if (b.heightFt !== undefined && b.heightFt !== "") heightCm = feetInchesToCm(num(b.heightFt), b.heightIn === undefined || b.heightIn === "" ? 0 : num(b.heightIn));
  if (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 230) return { ok: false, error: "Please enter your height in centimetres (120 to 230) or in feet and inches." };
  const size = (c.sizes ?? []).find((s) => s.toLowerCase() === clean(b.size, 10).toLowerCase());
  if (!size) return { ok: false, error: "Please choose your usual clothing size." };
  const colour = (c.colours ?? []).find((s) => s.toLowerCase() === clean(b.colour, 30).toLowerCase());
  if (!colour) return { ok: false, error: "Please choose a colour." };
  let chestCm: number | null = null;
  if (b.chestCm !== undefined && b.chestCm !== "" && b.chestCm !== null) { chestCm = Math.round(num(b.chestCm)); if (!Number.isFinite(chestCm) || chestCm < 60 || chestCm > 160) return { ok: false, error: "Chest should be 60 to 160 cm, or leave it blank." }; }
  const phone = normalisePhone(b.phone);
  if (phone === "bad") return { ok: false, error: "That phone number does not look right. Leave it blank if you prefer." };
  const source = (SOURCES as readonly string[]).includes(String(b.source)) ? String(b.source) : "other";
  return { ok: true, record: { campaign: c.key, email, firstName, heightCm, size, colour, chestCm, phone, consent: b.consent === true, source, utm: parseUtm(b.utm), refCode: parseRefCode(b.ref), dedupeKey: dedupeKeyFor(c.key), retentionUntil: addMonths(today, c.retentionMonths) } };
}

// ── early-access tokens ─────────────────────────────────────────────────────────────────────────────────────
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export function newToken(): { token: string; hash: string } { const token = randomBytes(32).toString("base64url"); return { token, hash: hashToken(token) }; }
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export type EntryForRedeem = { id: string; email: string; status: string; campaign: string | null; redeem_expires_at: string | null; redeemed_at: string | null; redeem_started_at: string | null };
export type Redeem = { ok: true } | { ok: false; reason: "disabled" | "expired" | "used" | "in_progress" | "inactive" };
/** Whether a link may be used to start a purchase. The caller must ALSO have verified live Stripe, counted stock and the data switch. */
export function canRedeem(e: EntryForRedeem, c: Campaign, now: Date, holdMinutes = 45): Redeem {
  if (!c.redemptionEnabled) return { ok: false, reason: "disabled" };
  if (e.redeemed_at || e.status === "converted") return { ok: false, reason: "used" };
  if (e.status !== "active" && e.status !== "notified") return { ok: false, reason: "inactive" };
  if (!e.redeem_expires_at || Date.parse(e.redeem_expires_at) < now.getTime()) return { ok: false, reason: "expired" };
  if (e.redeem_started_at && now.getTime() - Date.parse(e.redeem_started_at) < holdMinutes * 60_000) return { ok: false, reason: "in_progress" };
  return { ok: true };
}

// ── demand forecast ─────────────────────────────────────────────────────────────────────────────────────────
export type Row = { colour: string | null; size: string | null; height_cm: number | null; source: string | null; utm: Record<string, string> | null; ref_code: string | null; consent: boolean; status: string; email: string };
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
    /** Scenarios, NOT predictions: units to buy if this share of registrants buy, rounded up per colour and size. */
    scenarios: scenarios.map((pct) => ({ pct, units: need(pct), total: Object.values(need(pct)).reduce((a, m) => a + Object.values(m as Record<string, number>).reduce((x, y) => x + y, 0), 0) })),
  };
}

// ── export and draft ────────────────────────────────────────────────────────────────────────────────────────
export const cell = (v: unknown) => { let s = v === null || v === undefined ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export function planningCsv(f: ReturnType<typeof forecast>, c: Campaign) {
  const lines = [["Colour", "Size", "Registrations", ...f.scenarios.map((s) => `Units at ${s.pct}% buying`)].map(cell).join(",")];
  for (const col of c.colours ?? []) for (const s of c.sizes ?? []) lines.push([col, s, f.grid[col][s], ...f.scenarios.map((x) => (x.units as Record<string, Record<string, number>>)[col][s])].map(cell).join(","));
  return lines.join("\n") + "\n";
}
export function entriesCsv(rows: Record<string, unknown>[]) {
  const cols = ["created_at", "first_name", "email", "phone", "height_cm", "size", "colour", "chest_cm", "consent", "status", "source", "ref_code", "retention_until"];
  return [cols.map(cell).join(","), ...rows.map((r) => cols.map((k) => cell(r[k])).join(","))].join("\n") + "\n";
}
export const OPT_OUT = "If you would rather not hear from us, reply STOP and we will not contact you again.";
/** Personalised early-access email for the founder to approve. The private link is included only when redemption is genuinely open. */
export function inviteDraft(e: { first_name: string; colour: string | null; size: string | null; height_cm: number | null }, c: Campaign, link: string | null) {
  const mine = [e.colour, e.size && `size ${e.size}`].filter(Boolean).join(", ");
  const price = c.earlyAccessPence ? `£${(c.earlyAccessPence / 100).toFixed(2)}` : null;
  const body = [
    `Assalamu alaikum ${e.first_name},`, "",
    `Thank you for registering your interest in the ${c.title}${mine ? ` (you told us: ${mine})` : ""}.`,
    link && price ? `You asked to hear first, so here is your private early access link at the planned early access price of ${price}. It is for you alone, works once and expires on a set date: ${link}` : `We do not have a purchase date yet. When we do, we will email you a private link. Registering was free and does not reserve stock.`,
    "", "Kind regards,", "Yaqeen Collective", "", OPT_OUT,
  ].join("\n");
  return { subject: link ? `Your early access to the ${c.title}` : `An update on the ${c.title}`, body };
}

/** An early-access purchase is exactly one unit of the campaign product (any colour or size the catalogue offers). Pure. */
export function earlyAccessLineOk(lines: { variantId: string; quantity: number }[], products: { handle: string; variants: { id: string }[] }[], handle: string | null): boolean {
  if (!handle || lines.length !== 1 || lines[0].quantity !== 1) return false;
  const p = products.find((x) => x.handle === handle);
  return Boolean(p && p.variants.some((v) => v.id === lines[0].variantId));
}
export const REDEEM_MESSAGES: Record<"disabled" | "expired" | "used" | "in_progress" | "inactive", string> = {
  disabled: "Early access purchases are not open yet. We will email you when they are.",
  expired: "This link has expired. Please reply to our email and we will help.",
  used: "This link has already been used.",
  in_progress: "A purchase from this link is already in progress. Please finish it or wait a few minutes.",
  inactive: "This link is no longer active.",
};
