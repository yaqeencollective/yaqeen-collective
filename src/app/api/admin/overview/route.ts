import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-route";
import { loadSalesForMonitor, loadVatConfig } from "@/lib/vat-data";
import { assess } from "@/lib/vat-monitor";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

const DAY = 86_400_000;

/**
 * Founder overview: real counts from the database only. Anything the system does not measure (visitors, conversion, ad spend) is NOT
 * invented: the `unavailable` list says so, and the dashboard shows it as "not tracked".
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const since30 = new Date(Date.now() - 30 * DAY).toISOString();
    const [orders, review, unfulfilled, variants, incoming, waitlist, subs, msgs, whole, integrity, products, mailFailed, mailQueued, hooksFailed] = await Promise.all([
      db.from("orders").select("total_pence,refunded_pence,payment_status,created_at,order_number").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).gte("created_at", since30).limit(5000),
      db.from("orders").select("order_number,review_reason", { count: "exact" }).or(LIVE_ORDERS_FILTER).eq("needs_review", true).limit(20),
      db.from("orders").select("order_number,created_at,customer_name", { count: "exact" }).or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded"]).in("fulfilment_status", ["unfulfilled", "packed"]).order("created_at").limit(20),
      db.from("product_variants").select("id,title,sku,inventory_quantity,product_id,products(handle,title,low_stock_threshold,lifecycle,purchasable,status)").not("inventory_quantity", "is", null).limit(2000),
      db.from("incoming_stock").select("quantity,eta,status").eq("status", "expected").limit(500),
      db.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("status", "active"),
      db.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed"),
      db.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new"),
      db.from("wholesale_enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
      db.rpc("inventory_integrity"),
      db.from("products").select("handle", { count: "exact", head: true }),
      db.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "failed"),
      db.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "queued"),
      db.from("webhook_events").select("id", { count: "exact", head: true }).in("status", ["failed", "dead"]),
    ]);
    const paid = (orders.data ?? []) as { total_pence: number; refunded_pence: number; payment_status: string }[];
    const gross = paid.reduce((s, o) => s + o.total_pence, 0);
    const refunded = paid.reduce((s, o) => s + (o.refunded_pence ?? 0), 0);
    type V = { id: string; title: string; sku: string | null; inventory_quantity: number; products: { handle: string; title: string; low_stock_threshold: number; lifecycle: string; purchasable: boolean; status: string } | null };
    const low = ((variants.data ?? []) as V[]).filter((v) => v.products && v.products.lifecycle === "live" && v.products.status === "active" && v.inventory_quantity <= v.products.low_stock_threshold)
      .map((v) => ({ id: v.id, product: v.products!.title, handle: v.products!.handle, variant: v.title, sku: v.sku, stock: v.inventory_quantity })).slice(0, 25);
    // VAT early warning. A failure here must never break the overview, so it is simply left out.
    let vat: { trailing12Pence: number; thresholdPence: number; percent: number; state: string; label: string | null; registered: boolean } | null = null;
    try {
      const asOf = new Date().toISOString().slice(0, 10);
      const cfg = await loadVatConfig(db);
      const a = assess((await loadSalesForMonitor(db, asOf)).sales, cfg, asOf);
      vat = { trailing12Pence: a.trailing12Pence, thresholdPence: cfg.registrationThresholdPence, percent: a.percentOfThreshold, state: a.state, label: a.level?.label ?? null, registered: cfg.registered };
    } catch { vat = null; }
    const incomingRows = (incoming.data ?? []) as { quantity: number; eta: string | null }[];
    return NextResponse.json({
      window: "last 30 days",
      orders: { paid: paid.length, grossPence: gross, refundedPence: refunded, netPence: gross - refunded },
      needsReview: { count: review.count ?? 0, orders: review.data ?? [] },
      toFulfil: { count: unfulfilled.count ?? 0, orders: unfulfilled.data ?? [] },
      lowStock: low,
      incoming: { shipments: incomingRows.length, units: incomingRows.reduce((s, r) => s + r.quantity, 0), nextEta: incomingRows.map((r) => r.eta).filter(Boolean).sort()[0] ?? null },
      people: { waitlistActive: waitlist.count ?? 0, subscribers: subs.count ?? 0, newMessages: msgs.count ?? 0, newWholesale: whole.count ?? 0 },
      integrity: (integrity.data ?? []).filter((r: { n: number }) => r.n > 0),
      products: products.count ?? 0,
      vat,
      systems: { emailFailed: mailFailed.count ?? 0, emailQueued: mailQueued.count ?? 0, webhookFailed: hooksFailed.count ?? 0 },
      unavailable: ["Website visitors and conversion rate (analytics is not switched on)", "Advertising spend and return (no ad accounts connected)", "Profit per order (needs supplier costs entered under Ramadan Launch)"],
    });
  });
}
