/**
 * Affiliate commission and profitability rules (pure, tested). Revenue comes only from paid orders; one commission per order (the database
 * also forbids a second); nothing is ever paid by code. A missing cost is flagged, never treated as zero.
 */

export type Terms = { id: string; commission_bps: number; window_days: number; discount_code: string | null; status: "proposed" | "approved" | "ended" };
export type CreatorFacts = { id: string; code: string; emails: string[]; name: string };
export type OrderFacts = {
  id: string; email: string | null; customer_name: string | null; total_pence: number; shipping_pence: number; discount_pence: number; refunded_pence: number;
  payment_status: string; fulfilment_status: string; discount_code?: string | null; paid_at: string | null;
};

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
/** Gmail-style dots and +tags are ignored so a self-referral cannot hide behind them. */
export function canonicalEmail(e: string | null | undefined): string {
  const [local = "", domain = ""] = norm(e).split("@");
  const l = /^(gmail|googlemail)\./.test(domain) ? local.split("+")[0].replace(/\./g, "") : local.split("+")[0];
  return `${l}@${domain === "googlemail.com" ? "gmail.com" : domain}`;
}

export const goodsPence = (o: Pick<OrderFacts, "total_pence" | "shipping_pence" | "refunded_pence">) => Math.max(0, o.total_pence - o.shipping_pence - o.refunded_pence);
export const commissionOf = (basePence: number, bps: number) => Math.round((basePence * bps) / 10_000);

export type Eligibility = { eligible: boolean; reasons: string[]; flags: string[] };
/**
 * Whether an order earns commission under the creator's approved terms. Hard stops make it ineligible; soft flags keep the entry
 * pending until the founder reviews it (it cannot be approved by accident: the database requires an approver on a flagged entry).
 */
export function eligibility(o: OrderFacts, creator: CreatorFacts, terms: Terms | null, touchAgeDays: number | null): Eligibility {
  const reasons: string[] = []; const flags: string[] = [];
  if (!terms || terms.status !== "approved") reasons.push("No approved affiliate terms.");
  if (o.payment_status !== "paid" && o.payment_status !== "partially_refunded") reasons.push("The order is not paid.");
  if (o.fulfilment_status === "cancelled") reasons.push("The order was cancelled.");
  if (terms && touchAgeDays != null && touchAgeDays > terms.window_days) reasons.push(`The link was used ${Math.floor(touchAgeDays)} days before the order; the window is ${terms.window_days}.`);
  const buyer = canonicalEmail(o.email);
  if (buyer && creator.emails.some((e) => canonicalEmail(e) === buyer)) reasons.push("Self-referral: the buyer's email matches the creator.");
  else if (o.customer_name && norm(o.customer_name) === norm(creator.name)) flags.push("name_matches_creator");
  if (terms?.discount_code && o.discount_code && norm(o.discount_code) !== norm(terms.discount_code)) flags.push("other_discount_code_used");
  if (o.discount_pence > 0 && !terms?.discount_code) flags.push("discount_applied_without_approved_code");
  if (goodsPence(o) === 0) reasons.push("No commissionable goods value after refunds.");
  return { eligible: reasons.length === 0, reasons, flags };
}

export type EntryState = { base_pence: number; commission_pence: number; paid_pence: number; status: "pending" | "approved" | "paid" | "void"; rate_bps: number };
/** After a refund or cancellation: the new entitlement, and what must be recovered or offset if it was already paid. */
export function reconcile(e: EntryState, o: Pick<OrderFacts, "total_pence" | "shipping_pence" | "refunded_pence" | "fulfilment_status" | "payment_status">): { base_pence: number; commission_pence: number; status: EntryState["status"]; owed_back_pence: number } {
  const cancelled = o.fulfilment_status === "cancelled" || o.payment_status === "refunded";
  const base = cancelled ? 0 : goodsPence(o);
  const commission = commissionOf(base, e.rate_bps);
  const status = cancelled && e.paid_pence === 0 ? "void" : e.status;
  return { base_pence: base, commission_pence: commission, status, owed_back_pence: Math.max(0, e.paid_pence - commission) };
}

/** Summary per payout state for a creator. "Pending" is not yet approved; "approved" is owed; "paid" is settled. */
export function summarise(entries: EntryState[]) {
  const sum = (f: (e: EntryState) => boolean, v: (e: EntryState) => number) => entries.filter(f).reduce((s, e) => s + v(e), 0);
  return {
    orders: entries.filter((e) => e.status !== "void").length,
    revenuePence: sum((e) => e.status !== "void", (e) => e.base_pence),
    pendingPence: sum((e) => e.status === "pending", (e) => e.commission_pence),
    approvedPence: sum((e) => e.status === "approved", (e) => e.commission_pence - e.paid_pence),
    paidPence: sum((e) => true, (e) => e.paid_pence),
    clawbackPence: sum((e) => e.status === "paid", (e) => Math.max(0, e.paid_pence - e.commission_pence)),
  };
}

// ─────────────────────────────────────────────────────────────────────────── profitability

export type Fee = { bps: number; fixedPence: number };
export type EconomicsInput = {
  revenuePence: number;            // customer paid, goods only (excluding shipping)
  discountPence: number;           // already deducted from revenue? No: revenue here is after discount; shown for reporting
  shippingChargedPence: number;
  unitCostPence: number | null;    // landed product cost for the goods sold; null = not entered
  packagingPence: number | null;
  deliveryCostPence: number | null;
  refundedPence: number;
  commissionPence: number;
  fee: Fee | null;                 // payment processing; null = not configured
};
export type Economics = { contributionPence: number | null; marginPct: number | null; lines: Record<string, number | null>; missing: string[] };

/**
 * Contribution profit for one order or an aggregate. If any cost is unknown the result is `null` with the missing items named:
 * a missing cost is never assumed to be zero, because that would make every affiliate look profitable.
 */
export function contribution(i: EconomicsInput): Economics {
  const missing: string[] = [];
  if (i.unitCostPence == null) missing.push("product cost");
  if (i.packagingPence == null) missing.push("packaging cost");
  if (i.deliveryCostPence == null) missing.push("delivery cost");
  if (i.fee == null) missing.push("payment fee settings");
  const netRevenue = Math.max(0, i.revenuePence - i.refundedPence);
  const fee = i.fee ? Math.round((netRevenue + i.shippingChargedPence) * i.fee.bps / 10_000) + (netRevenue > 0 ? i.fee.fixedPence : 0) : null;
  const subsidy = i.deliveryCostPence == null ? null : i.deliveryCostPence - i.shippingChargedPence;
  const lines = { revenue: netRevenue, productCost: i.unitCostPence, packaging: i.packagingPence, deliverySubsidy: subsidy, paymentFee: fee, commission: i.commissionPence };
  if (missing.length) return { contributionPence: null, marginPct: null, lines, missing };
  const c = netRevenue - (i.unitCostPence as number) - (i.packagingPence as number) - (subsidy as number) - (fee as number) - i.commissionPence;
  return { contributionPence: c, marginPct: netRevenue > 0 ? Math.round((c / netRevenue) * 1000) / 10 : null, lines, missing };
}

export type Verdict = "viable" | "thin" | "loss_making" | "incomplete";
/**
 * Before agreeing terms: what one typical order earns at this commission rate (and with a code discount), and the highest commission that still
 * leaves the minimum margin. `minMarginPct` is the founder's own setting; there is no built-in default to assume.
 */
export function projectAgreement(input: { typicalGoodsPence: number | null; discountPct: number; commissionBps: number; unitCostPence: number | null; packagingPence: number | null; deliveryCostPence: number | null; shippingChargedPence: number; fee: Fee | null; minMarginPct: number | null }) {
  if (input.typicalGoodsPence == null) return { verdict: "incomplete" as Verdict, economics: null, maxCommissionBps: null, missing: ["typical order value"] };
  const goods = Math.round(input.typicalGoodsPence * (1 - input.discountPct / 100));
  const run = (bps: number) => contribution({ revenuePence: goods, discountPence: input.typicalGoodsPence! - goods, shippingChargedPence: input.shippingChargedPence, unitCostPence: input.unitCostPence, packagingPence: input.packagingPence, deliveryCostPence: input.deliveryCostPence, refundedPence: 0, commissionPence: commissionOf(goods, bps), fee: input.fee });
  const e = run(input.commissionBps);
  if (e.contributionPence == null) return { verdict: "incomplete" as Verdict, economics: e, maxCommissionBps: null, missing: e.missing };
  let max: number | null = null;
  if (input.minMarginPct != null) {
    const zero = run(0);
    const headroom = (zero.contributionPence as number) - Math.round((goods * input.minMarginPct) / 100);
    max = headroom <= 0 ? 0 : Math.min(5000, Math.floor((headroom / goods) * 10_000));
  }
  const margin = e.marginPct ?? -100;
  const verdict: Verdict = e.contributionPence <= 0 ? "loss_making" : input.minMarginPct != null && margin < input.minMarginPct ? "thin" : "viable";
  return { verdict, economics: e, maxCommissionBps: max, missing: [] as string[] };
}

export const validDiscountCode = (c: unknown): c is string => typeof c === "string" && /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(c);

/** Short referral link for a creator. The code is the only thing in the URL: no name, no email. */
export const referralLink = (site: string, code: string) => `${site.replace(/\/$/, "")}/?ref=${encodeURIComponent(code)}`;
