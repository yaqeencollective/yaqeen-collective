/**
 * Affiliate monitor (pure, tested, no model, no cost). Watches each partner's activity, attributed orders, commission owed, refund
 * adjustments, contribution profit and arrangements that lose money. It reports; it never approves, pays or changes terms.
 */
import { summarise, type EntryState, type Economics, type Terms } from "./affiliate";

export type PartnerInput = {
  creator: { id: string; name: string; code: string };
  terms: Pick<Terms, "commission_bps" | "window_days" | "discount_code" | "status"> | null;
  entries: (EntryState & { flags?: string[]; economics: Economics })[];
  lastOrderOn: string | null;
  giftCostPence: number | null; giftCount: number;
};
export type Alert = { level: "act" | "watch" | "info"; text: string };
export type PartnerRow = {
  creator: PartnerInput["creator"]; commissionPct: number | null; orders: number; revenuePence: number; pendingPence: number; owedPence: number; paidPence: number; clawbackPence: number;
  contributionPence: number | null; contributionMissing: string[]; giftCostPence: number | null; netAfterGiftsPence: number | null; flaggedEntries: number; alerts: Alert[];
};

const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export function monitorPartners(partners: PartnerInput[], today: string, inactiveDays = 45): { rows: PartnerRow[]; totals: { owedPence: number; pendingPence: number; paidPence: number; clawbackPence: number; revenuePence: number }; alerts: Alert[] } {
  const rows = partners.map((p): PartnerRow => {
    const sum = summarise(p.entries);
    const live = p.entries.filter((e) => e.status !== "void");
    const missing = [...new Set(live.flatMap((e) => e.economics.missing))];
    const known = live.every((e) => e.economics.contributionPence != null);
    const contribution = live.length === 0 ? 0 : known ? live.reduce((s, e) => s + (e.economics.contributionPence as number), 0) : null;
    const net = contribution == null || p.giftCostPence == null ? null : contribution - p.giftCostPence;
    const alerts: Alert[] = [];
    const flagged = p.entries.filter((e) => (e.flags ?? []).length && e.status !== "void").length;
    if (flagged) alerts.push({ level: "act", text: `${flagged} order${flagged === 1 ? "" : "s"} flagged for review before commission is approved.` });
    if (sum.clawbackPence > 0) alerts.push({ level: "act", text: `${gbp(sum.clawbackPence)} was paid on orders since refunded. Offset it against the next payout or ask for it back.` });
    if (sum.approvedPence > 0) alerts.push({ level: "watch", text: `${gbp(sum.approvedPence)} approved and not yet paid.` });
    if (contribution != null && contribution < 0) alerts.push({ level: "act", text: `Losing money: contribution is ${gbp(contribution)} after commission. Review the discount and commission.` });
    else if (contribution == null && live.length) alerts.push({ level: "watch", text: `Profit unknown: ${missing.join(", ")} not entered.` });
    if (net != null && net < 0 && (contribution ?? 0) >= 0) alerts.push({ level: "watch", text: `Gifts cost more than the orders have earned so far (${gbp(net)}).` });
    if (p.giftCount > 0 && p.giftCostPence == null) alerts.push({ level: "watch", text: "A gift has no cost recorded, so the net result cannot be worked out." });
    if (p.terms?.status === "approved" && live.length === 0 && p.lastOrderOn == null) alerts.push({ level: "info", text: "Approved terms, no attributed orders yet." });
    if (p.terms?.status === "approved" && p.lastOrderOn && daysBetween(p.lastOrderOn, today) > inactiveDays) alerts.push({ level: "info", text: `No orders for ${daysBetween(p.lastOrderOn, today)} days.` });
    if (!p.terms && live.length) alerts.push({ level: "act", text: "Orders attributed but no approved terms on record." });
    return { creator: p.creator, commissionPct: p.terms ? p.terms.commission_bps / 100 : null, orders: sum.orders, revenuePence: sum.revenuePence, pendingPence: sum.pendingPence, owedPence: sum.approvedPence, paidPence: sum.paidPence, clawbackPence: sum.clawbackPence,
      contributionPence: contribution, contributionMissing: missing, giftCostPence: p.giftCostPence, netAfterGiftsPence: net, flaggedEntries: flagged, alerts };
  });
  const totals = rows.reduce((t, r) => ({ owedPence: t.owedPence + r.owedPence, pendingPence: t.pendingPence + r.pendingPence, paidPence: t.paidPence + r.paidPence, clawbackPence: t.clawbackPence + r.clawbackPence, revenuePence: t.revenuePence + r.revenuePence }), { owedPence: 0, pendingPence: 0, paidPence: 0, clawbackPence: 0, revenuePence: 0 });
  const order = { act: 0, watch: 1, info: 2 } as const;
  const alerts = rows.flatMap((r) => r.alerts.map((a) => ({ ...a, text: `${r.creator.name}: ${a.text}` }))).sort((a, b) => order[a.level] - order[b.level]);
  return { rows, totals, alerts };
}
