/**
 * Business expense ledger maths. Pure (no I/O) and unit-tested. Amounts are integer GBP pence.
 * Recurring expenses (monthly or annual) are modelled by their first payment date and frequency, so history and cash-out for any
 * period are derived, not guessed. Nothing is invented: with no expenses recorded every total is zero and says so.
 */
export const CATEGORIES = [
  ["hosting", "Website hosting"], ["database", "Database infrastructure"], ["ai", "AI services"], ["video", "Video-generation services"],
  ["email", "Email"], ["domains", "Domains"], ["software", "Software subscriptions"], ["sourcing", "Product sourcing"],
  ["samples", "Samples"], ["packaging", "Packaging"], ["shipping", "Shipping"], ["marketing", "Marketing"],
  ["gifting", "Influencer gifting"], ["advertising", "Advertising"], ["professional", "Professional services"], ["other", "Other business expenses"],
] as const;
export type Category = (typeof CATEGORIES)[number][0];
export const categoryLabel = (c: string) => CATEGORIES.find(([k]) => k === c)?.[1] ?? c;
export type Frequency = "one_off" | "monthly" | "annual";

export type Expense = {
  id?: string; name: string; category: Category; amountPence: number; currency: string; originalMinor?: number | null;
  frequency: Frequency; paidOn: string; nextRenewal?: string | null; merchant?: string | null; notes?: string | null;
  receiptUrl?: string | null; status: "active" | "cancelled"; cancelledOn?: string | null;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (s: unknown): s is string => typeof s === "string" && DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** `day` plus `n` calendar months, clamped to the end of a short month (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsClamped(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12), nm = (total % 12 + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Cost per month: monthly as is, annual divided by 12 (rounded), one-off none (it is not a running cost). */
export const monthlyEquivalent = (e: Pick<Expense, "amountPence" | "frequency">): number =>
  e.frequency === "monthly" ? e.amountPence : e.frequency === "annual" ? Math.round(e.amountPence / 12) : 0;

/** Payment dates inside [from, to] (inclusive). A cancelled expense stops after its cancellation date. */
export function occurrences(e: Pick<Expense, "paidOn" | "frequency" | "status" | "cancelledOn">, from: string, to: string): string[] {
  const out: string[] = [];
  const stop = e.status === "cancelled" && e.cancelledOn ? e.cancelledOn : "9999-12-31";
  const step = e.frequency === "monthly" ? 1 : e.frequency === "annual" ? 12 : 0;
  if (!step) return e.paidOn >= from && e.paidOn <= to && e.paidOn <= stop ? [e.paidOn] : [];
  for (let i = 0; i < 600; i++) {
    const d = addMonthsClamped(e.paidOn, i * step);
    if (d > to || d > stop) break;
    if (d >= from) out.push(d);
  }
  return out;
}

/** Cash paid out in a period for one or many expenses. */
export const cashSpent = (es: Expense[], from: string, to: string) => es.reduce((s, e) => s + occurrences(e, from, to).length * e.amountPence, 0);

/** The next payment on or after `asOf` for an active recurring expense, honouring an explicit renewal date the founder set. */
export function nextRenewal(e: Expense, asOf: string): string | null {
  if (e.status !== "active" || e.frequency === "one_off") return null;
  if (e.nextRenewal && e.nextRenewal >= asOf) return e.nextRenewal;
  const step = e.frequency === "monthly" ? 1 : 12;
  for (let i = 0; i < 600; i++) { const d = addMonthsClamped(e.paidOn, i * step); if (d >= asOf) return d; }
  return null;
}

export type LedgerSummary = {
  asOf: string; monthlyRecurringPence: number; annualisedRecurringPence: number; activeRecurring: number;
  thisMonthPence: number; last12MonthsPence: number;
  byCategory: { category: string; label: string; monthlyPence: number; last12Pence: number }[];
  renewals: { id?: string; name: string; on: string; amountPence: number; daysAway: number }[];
  cancelledSavingPence: number;
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function summarise(es: Expense[], asOf: string, renewalWindowDays = 60): LedgerSummary {
  const active = es.filter((e) => e.status === "active");
  const monthStart = `${asOf.slice(0, 7)}-01`;
  const yearAgo = addMonthsClamped(asOf, -12);
  const monthlyRecurringPence = active.reduce((s, e) => s + monthlyEquivalent(e), 0);
  const cats = new Map<string, { monthlyPence: number; last12Pence: number }>();
  for (const e of es) {
    const c = cats.get(e.category) ?? { monthlyPence: 0, last12Pence: 0 };
    if (e.status === "active") c.monthlyPence += monthlyEquivalent(e);
    c.last12Pence += occurrences(e, addMonthsClamped(yearAgo, 0), asOf).length * e.amountPence;
    cats.set(e.category, c);
  }
  const renewals = active.map((e) => { const on = nextRenewal(e, asOf); return on ? { id: e.id, name: e.name, on, amountPence: e.amountPence, daysAway: daysBetween(asOf, on) } : null; })
    .filter((r): r is NonNullable<typeof r> => r !== null && r.daysAway <= renewalWindowDays).sort((a, b) => a.on.localeCompare(b.on));
  return {
    asOf, monthlyRecurringPence, annualisedRecurringPence: active.reduce((s, e) => s + (e.frequency === "monthly" ? e.amountPence * 12 : e.frequency === "annual" ? e.amountPence : 0), 0),
    activeRecurring: active.filter((e) => e.frequency !== "one_off").length,
    thisMonthPence: cashSpent(es, monthStart, asOf), last12MonthsPence: cashSpent(es, addMonthsClamped(yearAgo, 0), asOf),
    byCategory: [...cats.entries()].map(([category, v]) => ({ category, label: categoryLabel(category), ...v })).sort((a, b) => b.monthlyPence - a.monthlyPence || b.last12Pence - a.last12Pence),
    renewals,
    cancelledSavingPence: es.filter((e) => e.status === "cancelled").reduce((s, e) => s + monthlyEquivalent(e), 0),
  };
}

// ─── Validation of founder input (server side; never trust the browser) ───

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const CATS = new Set<string>(CATEGORIES.map(([k]) => k));

/** Pounds as typed ("12", "12.5", "£1,200.99") to pence, or null. */
export function poundsToPence(v: unknown): number | null {
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.replace(/[£,\s]/g, "") : "";
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function parseExpense(raw: unknown): { ok: true; value: Expense } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = str(b.name, 120);
  if (name.length < 2) return { ok: false, error: "Give the expense a name." };
  if (typeof b.category !== "string" || !CATS.has(b.category)) return { ok: false, error: "Choose a category." };
  const amount = typeof b.amountPence === "number" && Number.isInteger(b.amountPence) ? b.amountPence : poundsToPence(b.amount);
  if (amount === null || amount < 0 || amount > 100_000_000) return { ok: false, error: "Enter the amount in pounds, for example 12.50." };
  const frequency = b.frequency === "monthly" || b.frequency === "annual" || b.frequency === "one_off" ? b.frequency : null;
  if (!frequency) return { ok: false, error: "Choose one-off, monthly or annual." };
  if (!isDay(b.paidOn)) return { ok: false, error: "Enter the payment date." };
  const nextR = b.nextRenewal ? b.nextRenewal : null;
  if (nextR !== null && !isDay(nextR)) return { ok: false, error: "The renewal date is not valid." };
  const receipt = str(b.receiptUrl, 500) || null;
  if (receipt && !/^https:\/\/[^\s]+$/.test(receipt)) return { ok: false, error: "A receipt link must start with https://." };
  const currency = (str(b.currency, 3) || "GBP").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { ok: false, error: "Currency must be a three-letter code such as GBP." };
  const status = b.status === "cancelled" ? "cancelled" : "active";
  const cancelledOn = status === "cancelled" ? (isDay(b.cancelledOn) ? b.cancelledOn : null) : null;
  if (status === "cancelled" && !cancelledOn) return { ok: false, error: "Enter the date it was cancelled." };
  return { ok: true, value: { name, category: b.category as Category, amountPence: amount, currency, frequency, paidOn: b.paidOn, nextRenewal: nextR, merchant: str(b.merchant, 120) || null, notes: str(b.notes, 1000) || null, receiptUrl: receipt, status, cancelledOn } };
}

// ─── CSV export (formula-injection safe) ───

const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;   // a spreadsheet must never run text a merchant or note contains
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function expensesCsv(es: Expense[]): string {
  const head = ["Name", "Category", "Amount (GBP)", "Currency", "Frequency", "Paid on", "Next renewal", "Monthly equivalent (GBP)", "Merchant", "Status", "Cancelled on", "Notes", "Receipt"];
  const rows = es.map((e) => [e.name, categoryLabel(e.category), (e.amountPence / 100).toFixed(2), e.currency, e.frequency, e.paidOn, e.nextRenewal ?? "", (monthlyEquivalent(e) / 100).toFixed(2), e.merchant ?? "", e.status, e.cancelledOn ?? "", e.notes ?? "", e.receiptUrl ?? ""]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

export const toRow = (e: Expense) => ({ name: e.name, category: e.category, amount_pence: e.amountPence, currency: e.currency, frequency: e.frequency, paid_on: e.paidOn, next_renewal: e.nextRenewal ?? null, merchant: e.merchant ?? null, notes: e.notes ?? null, receipt_url: e.receiptUrl ?? null, status: e.status, cancelled_on: e.cancelledOn ?? null });
export const fromRow = (r: Record<string, unknown>): Expense => ({ id: String(r.id), name: String(r.name), category: r.category as Category, amountPence: Number(r.amount_pence), currency: String(r.currency ?? "GBP"), frequency: r.frequency as Frequency, paidOn: String(r.paid_on), nextRenewal: (r.next_renewal as string | null) ?? null, merchant: (r.merchant as string | null) ?? null, notes: (r.notes as string | null) ?? null, receiptUrl: (r.receipt_url as string | null) ?? null, status: r.status === "cancelled" ? "cancelled" : "active", cancelledOn: (r.cancelled_on as string | null) ?? null });
