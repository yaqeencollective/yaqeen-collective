import "server-only";
import type { AdminDb } from "../admin-route";
import type { LaunchItem, LaunchSettings } from "../launch";
import { DEFAULT_SETTINGS } from "../launch";
import { creatorPerformance, creditable } from "../referral";
import { costFromRow, type CostRow } from "./costs";
import { fromRow as expenseFromRow, type Expense } from "./expenses";
import type { CatalogueVariant, FinOrder, Line } from "./profit";
import { normalisePlan, type PlanConfig } from "./planning";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

const PAGE = 1000;
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < 50; i++) {
    const { data, error } = await page(i * PAGE, i * PAGE + PAGE - 1);
    if (error) throw new Error("finance read failed");
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}
/** Optional tables (migration 017 may not be applied yet): a missing table reads as empty with a flag, never an error page. */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; missing: boolean }> {
  const r = await q;
  return r.error ? { rows: [], missing: true } : { rows: r.data ?? [], missing: false };
}

type Row = Record<string, unknown>;
export const launchFromRow = (r: Row): LaunchItem => ({
  productHandle: String(r.product_handle), unitCostPence: (r.unit_cost_pence as number | null) ?? null,
  shippingPerUnitPence: Number(r.shipping_per_unit_pence ?? 0), dutyPerUnitPence: Number(r.duty_per_unit_pence ?? 0), otherPerUnitPence: Number(r.other_per_unit_pence ?? 0),
  supplierVatPerUnitPence: Number(r.supplier_vat_per_unit_pence ?? 0), importVatPerUnitPence: Number(r.import_vat_per_unit_pence ?? 0),
  proposedRetailPence: (r.proposed_retail_pence as number | null) ?? null, moq: (r.moq as number | null) ?? null,
  plannedOrderQty: Number(r.planned_order_qty ?? 0), incomingQty: Number(r.incoming_qty ?? 0), incomingEta: (r.incoming_eta as string | null) ?? null,
  stage: (r.stage as LaunchItem["stage"]) ?? "researching", supplierName: (r.supplier_name as string | null) ?? null,
});

/** What the dashboard needs about a channel: where a paid order came from, in plain words. First-party attribution row, else creator code, else unattributed. */
export function channelOf(t: { source?: string | null; medium?: string | null; creator_code?: string | null } | undefined, creatorRef: string | null): string {
  if (creatorRef) return `Creator ${creatorRef}`;
  if (t?.creator_code) return `Creator ${t.creator_code}`;
  if (t?.source) return t.medium ? `${t.source} / ${t.medium}` : t.source;
  return "Unattributed";
}

export type FinanceData = {
  orders: FinOrder[]; costs: CostRow[]; launch: Record<string, LaunchItem>; expenses: Expense[]; variants: CatalogueVariant[];
  titles: Record<string, string>; settings: LaunchSettings; plan: PlanConfig; vatRegistered: boolean;
  commissionsByPeriod: (from: string, to: string) => number;
  missingTables: string[];
};

/** Everything the finance maths needs, read-only. Orders are loaded from `since` (Stripe is authoritative: only the orders table is used for revenue). */
export async function loadFinance(db: AdminDb, since: string): Promise<FinanceData> {
  const missingTables: string[] = [];
  const [orders, items, variants, products, launch, settingsRow, expenses, costs, creators, touches, planRow, vatRow] = await Promise.all([
    fetchAll<Row>((f, t) => db.from("orders").select("id,order_number,stripe_session_id,source,payment_status,total_pence,shipping_pence,discount_pence,refunded_pence,paid_at,created_at,creator_ref").or(LIVE_ORDERS_FILTER).gte("created_at", since).order("created_at").range(f, t)),
    fetchAll<Row>((f, t) => db.from("order_items").select("order_id,variant_id,sku,title,quantity,unit_pence").gte("created_at", since).order("created_at").range(f, t)),
    fetchAll<Row>((f, t) => db.from("product_variants").select("id,product_id,sku,price_amount,inventory_quantity").range(f, t)),
    fetchAll<Row>((f, t) => db.from("products").select("id,handle,title").range(f, t)),
    db.from("launch_items").select("*"),
    db.from("launch_settings").select("*").limit(1).maybeSingle(),
    soft<Row>(db.from("expenses").select("*").order("paid_on", { ascending: false }).limit(5000)),
    soft<Row>(db.from("product_costs").select("*").order("effective_from", { ascending: false }).limit(5000)),
    db.from("creators").select("code,commission_bps,status"),
    soft<Row>(db.from("attribution_touches").select("order_id,source,medium,creator_code").not("order_id", "is", null).limit(50_000)),
    db.from("site_content").select("value").eq("key", "config.finance_plan").maybeSingle(),
    db.from("site_content").select("value").eq("key", "config.vat").maybeSingle(),
  ]);
  if (expenses.missing) missingTables.push("expenses");
  if (costs.missing) missingTables.push("product_costs");

  const productById = new Map(products.map((p) => [String(p.id), { handle: String(p.handle), title: String(p.title) }]));
  const variantById = new Map(variants.map((v) => [String(v.id), v]));
  const titles: Record<string, string> = {};
  for (const p of productById.values()) titles[p.handle] = p.title;
  const touchByOrder = new Map(touches.rows.map((t) => [String(t.order_id), t as { source?: string | null; medium?: string | null; creator_code?: string | null }]));

  const linesByOrder = new Map<string, Line[]>();
  for (const it of items) {
    const v = it.variant_id ? variantById.get(String(it.variant_id)) : undefined;
    const handle = v ? productById.get(String(v.product_id))?.handle ?? null : null;
    const arr = linesByOrder.get(String(it.order_id)) ?? [];
    arr.push({ handle, sku: (it.sku as string | null) ?? null, title: String(it.title ?? ""), quantity: Number(it.quantity ?? 1), unitPence: it.unit_pence == null ? null : Number(it.unit_pence) });
    linesByOrder.set(String(it.order_id), arr);
  }
  const finOrders: FinOrder[] = orders.map((o) => ({
    id: String(o.id), number: (o.order_number as number | null) ?? null, day: String(o.paid_at ?? o.created_at).slice(0, 10), status: String(o.payment_status ?? ""),
    stripeSessionId: (o.stripe_session_id as string | null) ?? null, source: (o.source as string | null) ?? null,
    totalPence: Number(o.total_pence ?? 0), shippingPence: Number(o.shipping_pence ?? 0), discountPence: Number(o.discount_pence ?? 0), refundedPence: Number(o.refunded_pence ?? 0),
    lines: linesByOrder.get(String(o.id)) ?? [], creatorCode: (o.creator_ref as string | null) ?? null,
    channel: channelOf(touchByOrder.get(String(o.id)), (o.creator_ref as string | null) ?? null),
  }));

  const launchMap: Record<string, LaunchItem> = {};
  for (const r of (launch.data ?? []) as Row[]) launchMap[String(r.product_handle)] = launchFromRow(r);
  const sr = settingsRow.data as Row | null;
  const settings: LaunchSettings = sr ? { budgetPence: Number(sr.budget_pence), paymentFeeBps: Number(sr.payment_fee_bps), paymentFeeFixedPence: Number(sr.payment_fee_fixed_pence), packagingPerOrderPence: Number(sr.packaging_per_order_pence), postagePerOrderPence: Number(sr.postage_per_order_pence), waitlistConversionPct: Number(sr.waitlist_conversion_pct) } : DEFAULT_SETTINGS;

  const creatorList = ((creators.data ?? []) as { code: string; commission_bps: number | null; status: string }[]).filter(creditable);
  const commissionsByPeriod = (from: string, to: string) => {
    const refOrders = finOrders.filter((o) => o.creatorCode && o.day >= from && o.day <= to && ["paid", "partially_refunded", "refunded"].includes(o.status) && !(o.stripeSessionId ?? "").startsWith("cs_test_"))
      .map((o) => ({ creator_code: o.creatorCode as string, total_pence: o.totalPence, refunded_pence: o.refundedPence }));
    return creatorPerformance(creatorList, refOrders).reduce((s, c) => s + (c.commissionPence ?? 0), 0);
  };

  const catalogue: CatalogueVariant[] = variants.map((v) => {
    const p = productById.get(String(v.product_id));
    return { handle: p?.handle ?? "", title: p?.title ?? "", sku: (v.sku as string | null) ?? null, pricePence: Math.round(Number(v.price_amount ?? 0) * 100), onHand: v.inventory_quantity == null ? null : Number(v.inventory_quantity) };
  }).filter((v) => v.handle);

  return {
    orders: finOrders, costs: costs.rows.map(costFromRow), launch: launchMap, expenses: expenses.rows.map(expenseFromRow), variants: catalogue, titles, settings,
    plan: normalisePlan(planRow.data?.value), vatRegistered: Boolean((vatRow.data?.value as { registered?: boolean } | null)?.registered), commissionsByPeriod, missingTables,
  };
}
