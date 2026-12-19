/**
 * Gifting economics and safeguards (pure, tested). Every figure comes from the founder's own cost entries; an unknown cost is flagged and blocks
 * approval. A gift can never be conditional on a review or endorsement, and nothing is committed without the founder.
 */
export type Budget = { monthly_cap_pence: number | null; per_gift_cap_pence: number | null; per_creator_cap_pence: number | null };
export type GiftLine = { handle: string; quantity: number; unitCostPence: number | null; counted: number | null };
export type Proposal = { lines: GiftLine[]; packagingPence: number | null; deliveryPence: number | null; reason: string; opportunity: string | null };

export type Economics = { totalPence: number | null; productPence: number | null; missing: string[]; inventoryOk: boolean; inventoryNote: string | null };

export function giftEconomics(p: Proposal): Economics {
  const missing: string[] = [];
  const unknownCost = p.lines.some((l) => l.unitCostPence == null);
  if (unknownCost) missing.push("product cost");
  if (p.packagingPence == null) missing.push("packaging cost");
  if (p.deliveryPence == null) missing.push("delivery cost");
  const productPence = unknownCost ? null : p.lines.reduce((s, l) => s + (l.unitCostPence as number) * l.quantity, 0);
  const short = p.lines.find((l) => l.counted == null || l.counted < l.quantity);
  const inventoryOk = !short;
  const inventoryNote = short ? (short.counted == null ? `${short.handle}: stock has not been counted` : `${short.handle}: only ${short.counted} counted`) : null;
  const totalPence = missing.length ? null : (productPence as number) + (p.packagingPence as number) + (p.deliveryPence as number);
  return { totalPence, productPence, missing, inventoryOk, inventoryNote };
}

/** Why a proposal cannot be approved yet. Empty means the founder may approve it. Caps left blank block approval: nothing is assumed. */
export function approvalBlockers(e: Economics, p: Pick<Proposal, "reason">, budget: Budget, spentThisMonthPence: number, spentOnCreatorPence: number): string[] {
  const b: string[] = [];
  if (p.reason.trim().length < 5) b.push("Give the reason for this gift.");
  if (e.missing.length) b.push(`Enter the missing ${e.missing.join(", ")} (never assumed to be zero).`);
  if (!e.inventoryOk) b.push(e.inventoryNote ?? "Stock is not available.");
  if (budget.monthly_cap_pence == null || budget.per_gift_cap_pence == null || budget.per_creator_cap_pence == null) b.push("Set the gifting limits first (monthly, per gift, per creator).");
  if (e.totalPence != null && budget.per_gift_cap_pence != null && e.totalPence > budget.per_gift_cap_pence) b.push("Above the per-gift limit.");
  if (e.totalPence != null && budget.monthly_cap_pence != null && spentThisMonthPence + e.totalPence > budget.monthly_cap_pence) b.push("Would exceed the monthly gifting limit.");
  if (e.totalPence != null && budget.per_creator_cap_pence != null && spentOnCreatorPence + e.totalPence > budget.per_creator_cap_pence) b.push("Would exceed the limit for this creator.");
  return b;
}

const CONDITIONAL = /\b(in (return|exchange)|on condition|provided you|as long as you|must (post|review|tag)|(post|review|rate)\b.*\bin order to)\b/i;
/** A gift message or reason that makes the gift depend on a review or endorsement is refused. */
export const isConditionalWording = (text: string) => CONDITIONAL.test(text);

/** Spend counted against the budget: the actual cost once known, else the approved estimate. Cancelled and rejected gifts cost nothing. */
export function committedPence(rows: { status: string; actual_cost_pence: number | null; estimate_pence: number | null }[]): number {
  return rows.filter((r) => ["approved", "shipped", "delivered"].includes(r.status)).reduce((s, r) => s + (r.actual_cost_pence ?? r.estimate_pence ?? 0), 0);
}
