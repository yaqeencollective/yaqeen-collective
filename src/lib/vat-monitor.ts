/**
 * VAT turnover monitor. Pure and unit-tested: no database, no clock (the caller passes `asOf`). All money is integer pence.
 *
 * WHAT THIS IS: an early-warning dashboard. It never registers the business, never switches VAT collection on, and is not tax advice; confirm
 * with an accountant or HMRC. Yaqeen is NOT VAT-registered today.
 *
 * THE RULES IT MODELS (GOV.UK "Register for VAT", checked 6 Dec 2026; every number is configurable because Budgets change them):
 *  1. Historic test: at the end of ANY month, if taxable turnover for the previous 12 months is OVER the threshold (GBP 90,000 since 1 Apr 2024),
 *     registration is due within 30 days of that month end and takes effect from the first day of the second month after.
 *  2. Future test: if you expect taxable turnover in the NEXT 30 DAYS ALONE to be over the threshold, you must register by the end of that
 *     30-day period. This is a forecast the founder enters; the system cannot know it.
 *  Taxable turnover = standard-rated + zero-rated sales (delivery charges included), without VAT. Exempt and out-of-scope sales are excluded.
 *
 * NO DOUBLE COUNTING, by construction:
 *  - one source of truth per channel: website = `orders` (paid, live-mode only); Shopify history = `historical_orders`; every other channel =
 *    `sales_ledger`. The ledger cannot hold a "website" row at all (database check), and Shopify rows typed into the ledger are dropped when
 *    the same Shopify order is already in `historical_orders`.
 *  - every row has a key `channel|reference`; duplicates collapse to the highest-priority source and are reported.
 *  - the same reference and amount appearing in two different channels is flagged for a person to look at (never silently merged).
 */

export const CHANNELS = ["website", "shopify", "tiktok_shop", "wholesale", "in_person", "other"] as const;
export type Channel = (typeof CHANNELS)[number];
export const LEDGER_CHANNELS = CHANNELS.filter((c) => c !== "website") as Exclude<Channel, "website">[];
export const CHANNEL_LABEL: Record<Channel, string> = { website: "Website", shopify: "Shopify (history)", tiktok_shop: "TikTok Shop", wholesale: "Wholesale", in_person: "In person", other: "Other" };

export const TREATMENTS = ["standard", "zero", "exempt", "outside"] as const;
export type Treatment = (typeof TREATMENTS)[number];
/** Standard and zero-rated supplies count towards taxable turnover. Exempt and outside-the-scope do not. */
export const isTaxable = (t: Treatment) => t === "standard" || t === "zero";

export type SaleSource = "orders" | "historical" | "ledger";
const PRIORITY: Record<SaleSource, number> = { orders: 0, historical: 1, ledger: 2 };

export type SaleRow = { channel: Channel; ref: string; date: string; amountPence: number; treatment: Treatment; source: SaleSource; note?: string | null };

// ─── Dates (UTC calendar days, "YYYY-MM-DD") ───────────────────────────────────────────

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parseDay = (s: string) => new Date(`${s}T00:00:00Z`);
const fmt = (d: Date) => d.toISOString().slice(0, 10);
export const isDay = (s: unknown): s is string => typeof s === "string" && DAY.test(s) && !Number.isNaN(parseDay(s).getTime()) && fmt(parseDay(s)) === s;
export const addDays = (s: string, n: number) => fmt(new Date(parseDay(s).getTime() + n * 86_400_000));
export const endOfMonth = (s: string) => { const d = parseDay(s); return fmt(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))); };
export const firstOfMonth = (s: string) => `${s.slice(0, 7)}-01`;
/** Same day-of-month n months away, clamped to the month's last day (31 Mar - 1 month = 28 Feb). */
export function addMonths(s: string, n: number): string {
  const d = parseDay(s); const day = d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return fmt(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(day, last))));
}
const monthsBack = (monthEnd: string, n: number) => endOfMonth(addMonths(firstOfMonth(monthEnd), -n));

// ─── Configuration (stored as site_content "config.vat") ───────────────────────────────

export type WarningLevel = { atPence: number; label: string };
export type VatConfig = {
  /** A RECORD of reality, not a switch: true only after HMRC has registered the business. It changes how supplier VAT is costed. It registers nothing. */
  registered: boolean;
  registrationThresholdPence: number;
  deregistrationThresholdPence: number;
  /** Early-warning levels, ascending. Founder asked for 60k, 75k, 85k and 90k. */
  warnings: WarningLevel[];
  futureWindowDays: number;
  /** The founder's honest estimate of taxable sales in the next `futureWindowDays` days. Null = no estimate. */
  expectedNextWindowPence: number | null;
  expectedUpdatedOn: string | null;
  expectedNote: string;
  /** From this day the website is live; Shopify rows on or after it are flagged as a possible overlap. Null = not set. */
  websiteLiveFrom: string | null;
  verifiedOn: string;
  source: string;
};

export const DEFAULT_VAT: VatConfig = {
  registered: false,
  registrationThresholdPence: 9_000_000,
  deregistrationThresholdPence: 8_800_000,
  warnings: [
    { atPence: 6_000_000, label: "Watch" },
    { atPence: 7_500_000, label: "Prepare" },
    { atPence: 8_500_000, label: "Act soon" },
    { atPence: 9_000_000, label: "At the threshold" },
  ],
  futureWindowDays: 30,
  expectedNextWindowPence: null,
  expectedUpdatedOn: null,
  expectedNote: "",
  websiteLiveFrom: null,
  verifiedOn: "2026-12-06",
  source: "https://www.gov.uk/register-for-vat",
};

const MAX_PENCE = 1_000_000_000;
const isInt = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Tolerant read of a stored value: anything invalid falls back to the default for that field. */
export function mergeVat(v: unknown): VatConfig {
  const p = parseVatConfig(v);
  if (p.ok) return p.value;
  const o = isObj(v) ? v : {};
  const merged: Record<string, unknown> = { ...DEFAULT_VAT };
  for (const k of Object.keys(DEFAULT_VAT)) {
    if (k in o) { const t = parseVatConfig({ ...DEFAULT_VAT, [k]: o[k] }); if (t.ok) merged[k] = (t.value as Record<string, unknown>)[k]; }
  }
  return merged as VatConfig;
}

export function parseVatConfig(v: unknown): { ok: true; value: VatConfig } | { ok: false; error: string } {
  if (!isObj(v)) return { ok: false, error: "Invalid VAT settings." };
  const d = DEFAULT_VAT;
  const reg = v.registrationThresholdPence ?? d.registrationThresholdPence;
  const dereg = v.deregistrationThresholdPence ?? d.deregistrationThresholdPence;
  if (!isInt(reg, 1, MAX_PENCE)) return { ok: false, error: "The registration threshold must be a positive amount." };
  if (!isInt(dereg, 1, MAX_PENCE)) return { ok: false, error: "The deregistration threshold must be a positive amount." };
  if (dereg > reg) return { ok: false, error: "The deregistration threshold cannot be above the registration threshold." };
  const rawW = v.warnings ?? d.warnings;
  if (!Array.isArray(rawW) || rawW.length > 8) return { ok: false, error: "Use up to 8 warning levels." };
  const ws: WarningLevel[] = [];
  for (const w of rawW) {
    if (!isObj(w) || !isInt(w.atPence, 1, MAX_PENCE) || typeof w.label !== "string" || !w.label.trim() || w.label.trim().length > 40) return { ok: false, error: "Each warning level needs an amount and a short label." };
    ws.push({ atPence: w.atPence, label: w.label.trim() });
  }
  ws.sort((a, b) => a.atPence - b.atPence);
  for (let i = 1; i < ws.length; i++) if (ws[i].atPence === ws[i - 1].atPence) return { ok: false, error: "Two warning levels have the same amount." };
  const win = v.futureWindowDays ?? d.futureWindowDays;
  if (!isInt(win, 1, 90)) return { ok: false, error: "The forward window must be between 1 and 90 days." };
  const exp = v.expectedNextWindowPence === undefined ? d.expectedNextWindowPence : v.expectedNextWindowPence;
  if (exp !== null && !isInt(exp, 0, MAX_PENCE)) return { ok: false, error: "The expected turnover must be an amount or empty." };
  const upd = v.expectedUpdatedOn === undefined ? d.expectedUpdatedOn : v.expectedUpdatedOn;
  if (upd !== null && !isDay(upd)) return { ok: false, error: "The estimate date must be a valid date." };
  if (exp !== null && upd === null) return { ok: false, error: "Add the date you made the estimate." };
  const live = v.websiteLiveFrom === undefined ? d.websiteLiveFrom : v.websiteLiveFrom;
  if (live !== null && !isDay(live)) return { ok: false, error: "The website go-live date must be a valid date." };
  const note = typeof v.expectedNote === "string" ? v.expectedNote.trim().slice(0, 300) : d.expectedNote;
  const verified = v.verifiedOn === undefined ? d.verifiedOn : v.verifiedOn;
  if (!isDay(verified)) return { ok: false, error: "The 'thresholds checked on' date must be a valid date." };
  return { ok: true, value: { registered: v.registered === true, registrationThresholdPence: reg, deregistrationThresholdPence: dereg, warnings: ws, futureWindowDays: win, expectedNextWindowPence: exp, expectedUpdatedOn: upd, expectedNote: note, websiteLiveFrom: live, verifiedOn: verified, source: typeof v.source === "string" && v.source.trim() ? v.source.trim().slice(0, 200) : d.source } };
}

// ─── Mapping source tables to rows (pure) ──────────────────────────────────────────────

export const normRef = (r: string) => r.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, " ");

export type OrderRow = { stripe_session_id?: string | null; order_number?: number | string | null; total_pence?: number | null; refunded_pence?: number | null; payment_status?: string | null; paid_at?: string | null; created_at?: string | null; source?: string | null };
/** Website orders that really took money: paid (or since refunded), live mode only, net of refunds. Stripe test-mode orders never count. */
export function ordersToSales(rows: OrderRow[]): { sales: SaleRow[]; testExcluded: number } {
  const sales: SaleRow[] = []; let testExcluded = 0;
  for (const o of rows) {
    if (!["paid", "partially_refunded", "refunded"].includes(o.payment_status ?? "")) continue;
    if ((o.stripe_session_id ?? "").startsWith("cs_test_")) { testExcluded++; continue; }
    const day = (o.paid_at ?? o.created_at ?? "").slice(0, 10);
    const net = (o.total_pence ?? 0) - (o.refunded_pence ?? 0);
    if (!isDay(day) || net === 0) continue;
    sales.push({ channel: o.source === "manual" ? "other" : "website", ref: String(o.order_number ?? o.stripe_session_id ?? ""), date: day, amountPence: net, treatment: "standard", source: "orders", note: o.source === "manual" ? "Manual order" : null });
  }
  return { sales, testExcluded };
}

export type HistoricalRow = { source?: string | null; source_order?: string | null; ordered_at?: string | null; total_pence?: number | null; tax_pence?: number | null; financial_status?: string | null; currency?: string | null };
const HISTORICAL_EXCLUDED = ["refunded", "voided", "cancelled", "canceled"];
/** Imported Shopify history. Refunded, voided and cancelled orders are left out. Partly refunded or unknown-status orders are counted in full (never under-count) and reported. */
export function historicalToSales(rows: HistoricalRow[]): { sales: SaleRow[]; uncertain: number; nonGbp: number } {
  const sales: SaleRow[] = []; let uncertain = 0; let nonGbp = 0;
  for (const h of rows) {
    const status = (h.financial_status ?? "").toLowerCase();
    if (HISTORICAL_EXCLUDED.includes(status)) continue;
    if ((h.currency ?? "GBP").toUpperCase() !== "GBP") { nonGbp++; continue; }
    const day = (h.ordered_at ?? "").slice(0, 10);
    const net = (h.total_pence ?? 0) - (h.tax_pence ?? 0);
    if (!isDay(day) || net === 0 || !h.source_order) continue;
    if (status === "partially_refunded" || status === "" || !["paid", "partially_paid", "authorized"].includes(status)) uncertain++;
    sales.push({ channel: (h.source ?? "shopify") === "shopify" ? "shopify" : "other", ref: h.source_order, date: day, amountPence: net, treatment: "standard", source: "historical" });
  }
  return { sales, uncertain, nonGbp };
}

export type LedgerRow = { channel: string; external_ref: string; sold_on: string; amount_pence: number; treatment?: string | null; note?: string | null };
export function ledgerToSales(rows: LedgerRow[]): SaleRow[] {
  const out: SaleRow[] = [];
  for (const l of rows) {
    if (!(CHANNELS as readonly string[]).includes(l.channel) || !isDay(l.sold_on) || !l.amount_pence) continue;
    const t = (TREATMENTS as readonly string[]).includes(l.treatment ?? "") ? (l.treatment as Treatment) : "standard";
    out.push({ channel: l.channel as Channel, ref: l.external_ref, date: l.sold_on, amountPence: l.amount_pence, treatment: t, source: "ledger", note: l.note ?? null });
  }
  return out;
}

// ─── De-duplication ─────────────────────────────────────────────────────────────────────

export type DuplicateReport = {
  dropped: { channel: Channel; ref: string; keptFrom: SaleSource; droppedFrom: SaleSource }[];
  possible: { a: { channel: Channel; ref: string }; b: { channel: Channel; ref: string }; amountPence: number; date: string }[];
  overlap: { channel: Channel; ref: string; date: string }[];
};

/** One row per `channel|reference`, keeping the highest-priority source. Cross-channel look-alikes and Shopify-after-go-live rows are reported, not removed. */
export function dedupeSales(rows: SaleRow[], websiteLiveFrom: string | null = null): { sales: SaleRow[]; report: DuplicateReport } {
  const best = new Map<string, SaleRow>();
  const dropped: DuplicateReport["dropped"] = [];
  for (const r of rows) {
    const k = `${r.channel}|${normRef(r.ref)}`;
    const cur = best.get(k);
    if (!cur) { best.set(k, r); continue; }
    const keep = PRIORITY[r.source] < PRIORITY[cur.source] ? r : cur;
    const lose = keep === r ? cur : r;
    best.set(k, keep);
    dropped.push({ channel: r.channel, ref: r.ref, keptFrom: keep.source, droppedFrom: lose.source });
  }
  const sales = [...best.values()];
  const possible: DuplicateReport["possible"] = [];
  const byRef = new Map<string, SaleRow[]>();
  for (const s of sales) { const n = normRef(s.ref); if (n.length >= 3) byRef.set(n, [...(byRef.get(n) ?? []), s]); }
  for (const group of byRef.values()) {
    for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      const a = group[i], b = group[j];
      if (a.channel !== b.channel && a.amountPence === b.amountPence) possible.push({ a: { channel: a.channel, ref: a.ref }, b: { channel: b.channel, ref: b.ref }, amountPence: a.amountPence, date: a.date });
    }
  }
  const overlap = websiteLiveFrom ? sales.filter((s) => s.channel === "shopify" && s.date >= websiteLiveFrom).map((s) => ({ channel: s.channel, ref: s.ref, date: s.date })) : [];
  return { sales, report: { dropped, possible, overlap } };
}

// ─── Assessment ─────────────────────────────────────────────────────────────────────────

const sumWindow = (rows: SaleRow[], afterExclusive: string, toInclusive: string) => rows.reduce((s, r) => (r.date > afterExclusive && r.date <= toInclusive ? s + r.amountPence : s), 0);

export type Assessment = {
  asOf: string;
  rowsCounted: number;
  excludedNonTaxablePence: number;
  duplicates: DuplicateReport;
  trailing12Pence: number;
  trailing12From: string;
  last30Pence: number;
  headroomPence: number;
  percentOfThreshold: number;
  byChannel: { channel: Channel; pence: number; rows: number }[];
  levels: (WarningLevel & { reached: boolean })[];
  level: WarningLevel | null;
  monthEnds: { monthEnd: string; pence: number; over: boolean }[];
  breach: { monthEnd: string; pence: number; notifyBy: string; effectiveFrom: string } | null;
  futureTest: { expectedPence: number | null; over: boolean; stale: boolean; mustRegisterBy: string | null; windowDays: number };
  runRate: { monthlyPence: number; monthsToThreshold: number | null };
  state: "clear" | "warning" | "over";
  registered: boolean;
};

export function assess(input: SaleRow[], cfg: VatConfig, asOf: string): Assessment {
  const { sales, report } = dedupeSales(input, cfg.websiteLiveFrom);
  const taxable = sales.filter((s) => isTaxable(s.treatment));
  const excluded = sales.filter((s) => !isTaxable(s.treatment)).reduce((s, r) => s + r.amountPence, 0);
  const from = addMonths(asOf, -12);
  const trailing = sumWindow(taxable, from, asOf);
  const last30 = sumWindow(taxable, addDays(asOf, -30), asOf);

  const byMap = new Map<Channel, { pence: number; rows: number }>();
  for (const s of taxable) if (s.date > from && s.date <= asOf) { const c = byMap.get(s.channel) ?? { pence: 0, rows: 0 }; byMap.set(s.channel, { pence: c.pence + s.amountPence, rows: c.rows + 1 }); }
  const byChannel = CHANNELS.map((channel) => ({ channel, ...(byMap.get(channel) ?? { pence: 0, rows: 0 }) }));

  const levels = cfg.warnings.map((w) => ({ ...w, reached: trailing >= w.atPence }));
  const reachedLevels = levels.filter((l) => l.reached);
  const level = reachedLevels.length ? { atPence: reachedLevels[reachedLevels.length - 1].atPence, label: reachedLevels[reachedLevels.length - 1].label } : null;

  // Completed month ends, newest first: the last 13 (a year of tests plus the one before it).
  const monthEnds: Assessment["monthEnds"] = [];
  let m = endOfMonth(asOf) <= asOf ? endOfMonth(asOf) : endOfMonth(addMonths(firstOfMonth(asOf), -1));
  for (let i = 0; i < 13; i++) {
    const pence = sumWindow(taxable, monthsBack(m, 12), m);
    monthEnds.push({ monthEnd: m, pence, over: pence > cfg.registrationThresholdPence });
    m = endOfMonth(addMonths(firstOfMonth(m), -1));
  }
  const firstOver = [...monthEnds].reverse().find((x) => x.over);
  const breach = firstOver ? { monthEnd: firstOver.monthEnd, pence: firstOver.pence, notifyBy: addDays(firstOver.monthEnd, 30), effectiveFrom: addMonths(firstOfMonth(firstOver.monthEnd), 2) } : null;

  const exp = cfg.expectedNextWindowPence;
  const futureOver = exp !== null && exp > cfg.registrationThresholdPence;
  const stale = exp !== null && (cfg.expectedUpdatedOn === null || cfg.expectedUpdatedOn < addDays(asOf, -cfg.futureWindowDays));
  const futureTest = { expectedPence: exp, over: futureOver, stale, mustRegisterBy: futureOver && cfg.expectedUpdatedOn ? addDays(cfg.expectedUpdatedOn, cfg.futureWindowDays) : null, windowDays: cfg.futureWindowDays };

  const monthTotal = (me: string) => sumWindow(taxable, addDays(firstOfMonth(me), -1), me);
  const monthly = Math.round(monthEnds.slice(0, 3).reduce((t, x) => t + monthTotal(x.monthEnd), 0) / 3);
  const headroom = cfg.registrationThresholdPence - trailing;
  const runRate = { monthlyPence: monthly, monthsToThreshold: monthly > 0 && headroom > 0 ? Math.round((headroom / monthly) * 10) / 10 : null };

  const over = trailing > cfg.registrationThresholdPence || breach !== null || futureOver;
  return {
    asOf, rowsCounted: sales.length, excludedNonTaxablePence: excluded, duplicates: report,
    trailing12Pence: trailing, trailing12From: from, last30Pence: last30, headroomPence: headroom,
    percentOfThreshold: Math.round((trailing / cfg.registrationThresholdPence) * 1000) / 10,
    byChannel, levels, level, monthEnds, breach, futureTest, runRate,
    state: over ? "over" : level ? "warning" : "clear", registered: cfg.registered,
  };
}

// ─── Ledger entry parsing (paste a CSV) ─────────────────────────────────────────────────

export type LedgerEntry = { channel: Exclude<Channel, "website">; external_ref: string; sold_on: string; amount_pence: number; treatment: Treatment; note: string | null };

const CHANNEL_ALIASES: Record<string, Exclude<Channel, "website">> = { shopify: "shopify", tiktok: "tiktok_shop", "tiktok shop": "tiktok_shop", tiktok_shop: "tiktok_shop", wholesale: "wholesale", "in person": "in_person", in_person: "in_person", inperson: "in_person", market: "in_person", other: "other" };

function parseDate(s: string): string | null {
  const t = s.trim();
  if (isDay(t)) return t;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);               // UK day first
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isDay(iso) ? iso : null;
}
export function parsePounds(s: string): number | null {
  const t = s.replace(/[£\s,]/g, "");
  if (!/^-?\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  const p = Math.round(Number(t) * 100);
  return p === 0 ? null : p;
}

/** Tabs (a paste from a spreadsheet) or commas, with "double quotes" so an amount like "1,234.50" stays whole. */
function splitFields(line: string): string[] {
  if (line.includes("\t")) return line.split("\t").map((p) => p.trim().replace(/^"|"$/g, ""));
  const out: string[] = []; let cur = ""; let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** One line per sale: `date, channel, reference, amount, [treatment], [note]`. A refund or credit note is a negative amount with its own reference. */
export function parseLedgerText(text: string, maxRows = 500): { entries: LedgerEntry[]; errors: { line: number; message: string }[] } {
  const entries: LedgerEntry[] = []; const errors: { line: number; message: string }[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#") || /^date\s*,/i.test(line)) return;
    if (entries.length >= maxRows) { if (errors.length === 0 || errors[errors.length - 1].message !== "Too many rows.") errors.push({ line: i + 1, message: "Too many rows." }); return; }
    const parts = splitFields(line);
    if (parts.length < 4) return void errors.push({ line: i + 1, message: "Use: date, channel, reference, amount." });
    const date = parseDate(parts[0]); if (!date) return void errors.push({ line: i + 1, message: "The date must be YYYY-MM-DD or DD/MM/YYYY." });
    const channel = CHANNEL_ALIASES[parts[1].toLowerCase()];
    if (!channel) return void errors.push({ line: i + 1, message: parts[1].toLowerCase() === "website" ? "Website sales come from orders automatically and cannot be typed in." : "Channel must be shopify, tiktok_shop, wholesale, in_person or other." });
    const ref = parts[2]; if (!ref || ref.length > 120) return void errors.push({ line: i + 1, message: "Add a reference (an order number, or a date label for a day's total)." });
    const amount = parsePounds(parts[3]); if (amount === null) return void errors.push({ line: i + 1, message: "The amount must be pounds and pence, e.g. 124.50 (negative for a refund)." });
    const treatment = parts[4] ? (TREATMENTS as readonly string[]).includes(parts[4].toLowerCase()) ? (parts[4].toLowerCase() as Treatment) : null : "standard";
    if (!treatment) return void errors.push({ line: i + 1, message: "Treatment must be standard, zero, exempt or outside." });
    const note = parts.slice(5).join(", ").trim().slice(0, 300) || null;
    entries.push({ channel, external_ref: ref, sold_on: date, amount_pence: amount, treatment, note });
  });
  const seen = new Set<string>(); const unique: LedgerEntry[] = [];
  for (const e of entries) { const k = `${e.channel}|${normRef(e.external_ref)}`; if (seen.has(k)) { errors.push({ line: 0, message: `"${e.external_ref}" appears twice for ${e.channel}; only the first is kept.` }); continue; } seen.add(k); unique.push(e); }
  return { entries: unique, errors };
}
