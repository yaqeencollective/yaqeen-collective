import "server-only";
import type { AdminDb } from "./admin-route";
import { addMonths, historicalToSales, ledgerToSales, mergeVat, ordersToSales, type HistoricalRow, type LedgerRow, type OrderRow, type SaleRow, type VatConfig } from "./vat-monitor";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

const PAGE = 1000;
/** Reads every page of a query (PostgREST returns at most 1000 rows at a time). Stops at 50 pages (50,000 rows) rather than loop forever. */
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < 50; i++) {
    const { data, error } = await page(i * PAGE, i * PAGE + PAGE - 1);
    if (error) throw new Error("vat-data read failed");
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

export async function loadVatConfig(db: AdminDb): Promise<VatConfig> {
  const { data } = await db.from("site_content").select("value").eq("key", "config.vat").maybeSingle();
  return mergeVat(data?.value);
}

export type MonitorData = {
  sales: SaleRow[];
  counts: { orders: number; historical: number; ledger: number };
  notes: { testOrdersExcluded: number; historicalUncertain: number; historicalNonGbp: number };
};

/**
 * All sales that could matter to a 12-month test run today: 27 months back covers the last 13 month-end tests. One source per channel:
 * website = orders, Shopify history = historical_orders, everything else = sales_ledger (de-duplication happens in the pure `assess`).
 */
export async function loadSalesForMonitor(db: AdminDb, asOf: string): Promise<MonitorData> {
  const since = addMonths(asOf, -27);
  const [orders, hist, ledger] = await Promise.all([
    fetchAll<OrderRow>((f, t) => db.from("orders").select("stripe_session_id,order_number,total_pence,refunded_pence,payment_status,paid_at,created_at,source").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).gte("created_at", since).order("created_at").range(f, t)),
    fetchAll<HistoricalRow>((f, t) => db.from("historical_orders").select("source,source_order,ordered_at,total_pence,tax_pence,financial_status,currency").gte("ordered_at", since).order("ordered_at").range(f, t)),
    fetchAll<LedgerRow>((f, t) => db.from("sales_ledger").select("channel,external_ref,sold_on,amount_pence,treatment,note").gte("sold_on", since).order("sold_on").range(f, t)),
  ]);
  const o = ordersToSales(orders); const h = historicalToSales(hist); const l = ledgerToSales(ledger);
  return {
    sales: [...o.sales, ...h.sales, ...l],
    counts: { orders: o.sales.length, historical: h.sales.length, ledger: l.length },
    notes: { testOrdersExcluded: o.testExcluded, historicalUncertain: h.uncertain, historicalNonGbp: h.nonGbp },
  };
}
