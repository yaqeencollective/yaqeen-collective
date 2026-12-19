import type { AdminDb } from "../admin-route";
import { loadFinance } from "../finance/data";
import { costOn } from "../finance/costs";
import { contribution, type Economics, type EntryState } from "./affiliate";
import { marketingProfitability, type CostLines, type Earned, type Profitability } from "./profitability";
import type { PartnerInput } from "./monitor";

/**
 * Reads for the acquisition dashboards and the rules agents. Read-only. A table that does not exist yet (database update 022 not applied)
 * gives an empty result, never an error, and an unknown cost stays unknown.
 */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const r = await q; return r.error ? [] : r.data ?? []; }
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

type OrderEcon = { goods: number; productCost: number | null; fulfilment: number | null; fee: number };
/** Per order: goods net of shipping and refunds, product cost, packaging and delivery, and the payment fee. Null where any line has no recorded cost. */
function orderEconomics(f: Awaited<ReturnType<typeof loadFinance>>) {
  const fee = (o: { totalPence: number }) => Math.round((o.totalPence * f.settings.paymentFeeBps) / 10_000) + f.settings.paymentFeeFixedPence;
  return new Map(f.orders.map((o): [string, OrderEcon] => {
    let product: number | null = 0; let fulfil: number | null = 0;
    for (const l of o.lines) {
      const c = l.handle ? costOn(f.costs, l.handle, l.sku, o.day, f.launch[l.handle]) : undefined;
      if (!c) { product = null; fulfil = null; break; }
      product = (product as number) + c.landedPence * l.quantity; fulfil = (fulfil as number) + c.fulfilmentPence * l.quantity;
    }
    if (o.lines.length === 0) { product = null; fulfil = null; }
    return [o.id, { goods: Math.max(0, o.totalPence - o.shippingPence - o.refundedPence), productCost: product, fulfilment: fulfil, fee: fee(o) }];
  }));
}

/** Marketing spend against what the attributed orders earned, for [from, to] (YYYY-MM-DD). Uses the finance numbers; nothing is re-entered. */
export async function loadMarketingProfit(db: AdminDb, from: string, to: string): Promise<{ result: Profitability; orders: number; costs: CostLines; notes: string[] }> {
  const f = await loadFinance(db, from);
  const econ = orderEconomics(f);
  const attributed = f.orders.filter((o) => o.creatorCode && o.day >= from && o.day <= to && ["paid", "partially_refunded"].includes(o.status) && !(o.stripeSessionId ?? "").startsWith("cs_test_"));
  const known = attributed.map((o) => econ.get(o.id)!);
  const earned: Earned = {
    orders: attributed.length, netGoodsPence: sum(known.map((e) => e.goods)),
    productCostPence: known.every((e) => e.productCost != null) ? sum(known.map((e) => e.productCost as number)) : null,
    deliverySubsidyPence: known.every((e) => e.fulfilment != null) ? sum(known.map((e) => e.fulfilment as number)) : null,
    paymentFeePence: sum(known.map((e) => e.fee)),
  };
  const [gifts, comms, usage] = await Promise.all([
    soft<Record<string, unknown>>(db.from("gift_proposals").select("status,product_cost_pence,packaging_pence,delivery_pence,actual_cost_pence,approved_at").in("status", ["approved", "shipped", "delivered"]).gte("approved_at", `${from}T00:00:00Z`).lte("approved_at", `${to}T23:59:59Z`).limit(500)),
    soft<Record<string, unknown>>(db.from("commission_entries").select("commission_pence,status,created_at").neq("status", "void").gte("created_at", `${from}T00:00:00Z`).lte("created_at", `${to}T23:59:59Z`).limit(2000)),
    db.from("ai_usage").select("cost_pence,occurred_at").gte("occurred_at", `${from}T00:00:00Z`).lte("occurred_at", `${to}T23:59:59Z`).limit(5000),
  ]);
  const inRange = f.expenses.filter((e) => e.status === "active" && e.paidOn >= from && e.paidOn <= to);
  const cat = (...c: string[]) => sum(inRange.filter((e) => c.includes(e.category)).map((e) => e.amountPence));
  const part = (k: "product_cost_pence" | "packaging_pence" | "delivery_pence") => (gifts.some((g) => g[k] == null && g.actual_cost_pence == null) ? null : sum(gifts.map((g) => Number(g[k] ?? 0))));
  const giftExpense = cat("gifting");
  const notes: string[] = [];
  if (giftExpense) notes.push("Gifting expenses entered in Finance are counted as gifted product cost. Record each gift as a proposal as well only if it is not already in Expenses, or it will count twice.");
  const costs: CostLines = {
    giftProductPence: part("product_cost_pence") == null ? null : (part("product_cost_pence") as number) + giftExpense, giftPackagingPence: part("packaging_pence"), giftDeliveryPence: part("delivery_pence"),
    commissionPence: comms.length || !f.missingTables.includes("commission_entries") ? sum(comms.map((c) => Number(c.commission_pence ?? 0))) : null,
    sponsorshipPence: cat("advertising"), aiSpendPence: usage.error ? null : sum(((usage.data ?? []) as { cost_pence: number }[]).map((u) => Number(u.cost_pence ?? 0))) + cat("ai"), otherPence: cat("marketing"),
  };
  return { result: marketingProfitability(costs, earned), orders: attributed.length, costs, notes };
}

/** One input per creator with approved terms or any commission entry, with per-order contribution built from recorded costs. */
export async function loadPartnerInputs(db: AdminDb, today: string): Promise<PartnerInput[]> {
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - 400 * 86_400_000).toISOString().slice(0, 10);
  const [creators, terms, entries, gifts] = await Promise.all([
    soft<{ id: string; name: string; code: string }>(db.from("creators").select("id,name,code").limit(1000)),
    soft<Record<string, unknown>>(db.from("affiliate_terms").select("creator_id,commission_bps,window_days,discount_code,status").in("status", ["approved", "proposed"]).limit(1000)),
    soft<Record<string, unknown>>(db.from("commission_entries").select("creator_id,order_id,rate_bps,base_pence,commission_pence,paid_pence,status,flags,created_at").limit(5000)),
    soft<Record<string, unknown>>(db.from("gift_proposals").select("creator_id,status,product_cost_pence,packaging_pence,delivery_pence").in("status", ["approved", "shipped", "delivered"]).limit(1000)),
  ]);
  if (!entries.length && !terms.length) return [];
  const f = await loadFinance(db, since); const econ = orderEconomics(f);
  const orderDay = new Map(f.orders.map((o) => [o.id, o.day]));
  const fee = { bps: f.settings.paymentFeeBps, fixedPence: f.settings.paymentFeeFixedPence };
  const live = new Map(terms.filter((t) => t.status === "approved").map((t) => [String(t.creator_id), t]));
  const ids = new Set<string>([...entries.map((e) => String(e.creator_id)), ...live.keys()]);
  return creators.filter((c) => ids.has(c.id)).map((c): PartnerInput => {
    const mine = entries.filter((e) => String(e.creator_id) === c.id);
    const g = gifts.filter((x) => String(x.creator_id) === c.id);
    const t = live.get(c.id);
    return {
      creator: c, terms: t ? { commission_bps: Number(t.commission_bps), window_days: Number(t.window_days), discount_code: (t.discount_code as string | null) ?? null, status: "approved" } : null,
      entries: mine.map((e): EntryState & { flags: string[]; economics: Economics } => {
        const o = econ.get(String(e.order_id));
        return { base_pence: Number(e.base_pence), commission_pence: Number(e.commission_pence), paid_pence: Number(e.paid_pence), status: e.status as EntryState["status"], rate_bps: Number(e.rate_bps), flags: (e.flags as string[]) ?? [],
          economics: contribution({ revenuePence: Number(e.base_pence), discountPence: 0, shippingChargedPence: 0, unitCostPence: o?.productCost ?? null, packagingPence: o?.fulfilment ?? null, deliveryCostPence: o?.fulfilment == null ? null : 0, refundedPence: 0, commissionPence: Number(e.commission_pence), fee }) };
      }),
      lastOrderOn: mine.map((e) => orderDay.get(String(e.order_id)) ?? "").filter(Boolean).sort().pop() ?? null,
      giftCount: g.length, giftCostPence: g.length === 0 ? 0 : g.some((x) => x.product_cost_pence == null || x.packaging_pence == null || x.delivery_pence == null) ? null : sum(g.map((x) => Number(x.product_cost_pence) + Number(x.packaging_pence) + Number(x.delivery_pence))),
    };
  });
}
