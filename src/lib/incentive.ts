/**
 * First-order incentive gate. A discount may only be advertised/issued when it is switched on, the owner has
 * approved it, AND the margin check passes. Pure + tested; the dashboard shows the same numbers.
 */
export type IncentiveInput = {
  percent: number;            // e.g. 10
  avgOrderGBP: number;        // average basket (ex. delivery) — use real data when available
  cogsPct: number;            // cost of goods as % of price (0–100), set by the owner
  shippingCostGBP: number;    // what the owner actually pays to ship an order (0 if charged to customer)
  paymentFeePct?: number;     // Stripe UK cards ≈ 1.5
  paymentFeeFixedGBP?: number;// ≈ 0.20
  minMarginPct: number;       // owner's floor for contribution margin AFTER the discount (of discounted revenue)
};
export type IncentiveCheck = { ok: boolean; marginPct: number; marginGBP: number; reason?: string };

export function checkIncentive(i: IncentiveInput): IncentiveCheck {
  if (!(i.percent > 0 && i.percent <= 50)) return { ok: false, marginPct: 0, marginGBP: 0, reason: "Discount must be between 1% and 50%." };
  if (!(i.avgOrderGBP > 0) || i.cogsPct <= 0 || i.cogsPct >= 100) return { ok: false, marginPct: 0, marginGBP: 0, reason: "Enter a real average order value and cost of goods first." };
  const revenue = i.avgOrderGBP * (1 - i.percent / 100);
  const cogs = i.avgOrderGBP * (i.cogsPct / 100);
  const fees = revenue * ((i.paymentFeePct ?? 1.5) / 100) + (i.paymentFeeFixedGBP ?? 0.2);
  const marginGBP = revenue - cogs - fees - i.shippingCostGBP;
  const marginPct = (marginGBP / revenue) * 100;
  const rounded = Math.round(marginPct * 10) / 10;
  return marginGBP > 0 && rounded >= i.minMarginPct
    ? { ok: true, marginPct: rounded, marginGBP: Math.round(marginGBP * 100) / 100 }
    : { ok: false, marginPct: rounded, marginGBP: Math.round(marginGBP * 100) / 100, reason: `Margin after discount is ${rounded}% — below your ${i.minMarginPct}% floor.` };
}

export type IncentiveConfig = { enabled: boolean; approved: boolean; percent: number; label: string };

/** Single source of truth for "may we show / issue the discount?" */
export function incentiveActive(c: IncentiveConfig): boolean {
  return c.enabled === true && c.approved === true && c.percent > 0;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
export function makeCode(prefix = "YAQEEN", bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(6))): string {
  return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}
