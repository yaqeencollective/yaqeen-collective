import { makeCode } from "./incentive";

/**
 * Customer referral rules (pure, tested). A code gives the friend a small offer and the referrer a credit, but ONLY when
 * the programme is switched on and approved by the founder, the friend's first order has cleared the refund window net of refunds,
 * it is not a self-referral, and the promotion engine says the offer is profitable. A qualifying referral becomes a proposal
 * that a human approves; this module never issues a code to Stripe, sends an email or pays anyone.
 */
export type ReferralConfig = { enabled: boolean; approved: boolean; friendOffPence: number; referrerCreditPence: number; minOrderPence: number; refundWindowDays: number; maxRewardsPerReferrer: number };
export const DEFAULT_REFERRAL: ReferralConfig = { enabled: false, approved: false, friendOffPence: 500, referrerCreditPence: 500, minOrderPence: 4000, refundWindowDays: 14, maxRewardsPerReferrer: 10 };

const n = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
export function parseReferralConfig(raw: unknown): ReferralConfig {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>; const D = DEFAULT_REFERRAL;
  return { enabled: b.enabled === true, approved: b.approved === true, friendOffPence: n(b.friendOffPence, D.friendOffPence, 0, 2000), referrerCreditPence: n(b.referrerCreditPence, D.referrerCreditPence, 0, 2000), minOrderPence: n(b.minOrderPence, D.minOrderPence, 0, 100_000), refundWindowDays: n(b.refundWindowDays, D.refundWindowDays, 0, 90), maxRewardsPerReferrer: n(b.maxRewardsPerReferrer, D.maxRewardsPerReferrer, 1, 100) };
}
/** The programme is live only when switched on AND approved. */
export const referralsLive = (c: ReferralConfig) => c.enabled && c.approved;

export const newReferralCode = (bytes?: Uint8Array) => makeCode("FRIEND", bytes);
export const isReferralCode = (s: unknown): s is string => typeof s === "string" && /^FRIEND-[A-Z0-9]{6,10}$/.test(s);
const norm = (e: string) => e.trim().toLowerCase();
/** Gmail-style aliases (a+b@, dots) are treated as the same person for self-referral checks. */
export function personKey(email: string): string {
  const [l = "", d = ""] = norm(email).split("@"); const gmail = d === "gmail.com" || d === "googlemail.com";
  return `${(gmail ? l.replace(/\./g, "") : l).split("+")[0]}@${gmail ? "gmail.com" : d}`;
}

export type QualifyInput = {
  config: ReferralConfig; referrerEmail: string; friendEmail: string;
  friendOrder: { netPence: number; paidAt: string } | null; friendPriorPaidOrders: number; referrerRewardsSoFar: number; friendAlreadyReferred: boolean; now: Date;
  /** Result of the promotion engine for this order; must be ok. */
  profitable: boolean;
};
export function qualifyReferral(i: QualifyInput): { qualified: boolean; reasons: string[]; friendOffPence: number; referrerCreditPence: number } {
  const reasons: string[] = [];
  if (!referralsLive(i.config)) reasons.push("The referral programme is not switched on and approved.");
  if (personKey(i.referrerEmail) === personKey(i.friendEmail)) reasons.push("A person cannot refer themselves.");
  if (i.friendAlreadyReferred) reasons.push("This friend has already been referred.");
  if (!i.friendOrder) reasons.push("The friend has not paid for an order yet.");
  else {
    if (i.friendPriorPaidOrders > 0) reasons.push("Only a friend's first order qualifies.");
    if (i.friendOrder.netPence < i.config.minOrderPence) reasons.push("The order is below the minimum after refunds.");
    const cleared = new Date(i.friendOrder.paidAt).getTime() + i.config.refundWindowDays * 86_400_000;
    if (i.now.getTime() < cleared) reasons.push("The refund window has not passed yet.");
  }
  if (i.referrerRewardsSoFar >= i.config.maxRewardsPerReferrer) reasons.push("This referrer has reached the reward limit.");
  if (!i.profitable) reasons.push("The promotion engine does not approve this offer for the order.");
  const q = reasons.length === 0;
  return { qualified: q, reasons, friendOffPence: q ? i.config.friendOffPence : 0, referrerCreditPence: q ? i.config.referrerCreditPence : 0 };
}

/** The FRIEND- code used on a Stripe session, from its (expanded) discounts. Pure. */
export function friendCodeFromSession(s: { discounts?: { promotion_code?: { code?: string } | string | null }[] | null }): string | null {
  for (const d of s.discounts ?? []) { const p = d.promotion_code; const c = typeof p === "object" && p ? p.code : null; if (c && isReferralCode(c)) return c; }
  return null;
}

