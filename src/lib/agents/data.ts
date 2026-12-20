import "server-only";
import type { AdminDb } from "../admin-route";
import { summarise } from "../insights";
import { loadSalesForMonitor, loadVatConfig } from "../vat-data";
import { assess, addDays } from "../vat-monitor";
import type { DigestInput } from "./digest";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { const r = await q; return r.error ? 0 : r.count ?? 0; };

/** Reads what the weekly digest needs. Each read is independent: a missing table or a failed query yields zero for that line, never a failed report. */
export async function gatherDigestInput(db: AdminDb, now: Date, env: Record<string, string | undefined> = process.env): Promise<DigestInput> {
  const asOf = now.toISOString().slice(0, 10);
  const horizon = addDays(asOf, 7);
  const monthStart = `${asOf.slice(0, 7)}-01T00:00:00.000Z`;

  const [monitor, vatCfg] = await Promise.all([loadSalesForMonitor(db, asOf).catch(() => null), loadVatConfig(db).catch(() => null)]);
  const sales = monitor?.sales ?? [];
  const revenue = monitor ? summarise(sales, asOf) : null;
  const last7 = sales.filter((s) => s.date >= addDays(asOf, -6) && s.date <= asOf).reduce((a, s) => a + s.amountPence, 0);
  let vat: DigestInput["vat"] = null;
  try { if (monitor && vatCfg) { const a = assess(sales, vatCfg, asOf); vat = { percent: a.percentOfThreshold, state: a.state, registered: vatCfg.registered }; } } catch { vat = null; }

  const [needReview, toFulfil, held, msgs, trade, uncounted, plan, creators, subs, waitlist, usage, cap, mailFailed, hooksFailed] = await Promise.all([
    count(db.from("orders").select("id", { count: "exact", head: true }).or(LIVE_ORDERS_FILTER).eq("needs_review", true)),
    count(db.from("orders").select("id", { count: "exact", head: true }).or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded"]).in("fulfilment_status", ["unfulfilled", "packed"])),
    count(db.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending")),
    count(db.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new")),
    count(db.from("wholesale_enquiries").select("id", { count: "exact", head: true }).eq("status", "new")),
    count(db.from("product_variants").select("id, products!inner(status)", { count: "exact", head: true }).is("inventory_quantity", null).eq("products.status", "active")),
    db.from("content_plan").select("title,due_on,channel").in("status", ["planned", "drafted"]).lte("due_on", horizon).order("due_on").limit(40),
    db.from("creators").select("status").limit(2000),
    count(db.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "subscribed")),
    count(db.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("status", "active")),
    db.from("ai_usage").select("cost_pence").gte("occurred_at", monthStart).limit(5000),
    db.from("ai_budget").select("monthly_cap_pence").limit(1),
    count(db.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "failed")),
    count(db.from("webhook_events").select("id", { count: "exact", head: true }).in("status", ["failed", "dead"])),
  ]);
  const planRows = ((plan.data ?? []) as { title: string; due_on: string; channel: string }[]);
  const cs = ((creators.data ?? []) as { status: string }[]);
  return {
    asOf,
    revenue: revenue && { last30Pence: revenue.last30Pence, prev30Pence: revenue.prev30Pence, change30Pct: revenue.change30Pct, orders30: revenue.orders30, avgOrderPence: revenue.avgOrderPence, trailing12Pence: revenue.trailing12Pence },
    last7Pence: last7,
    ordersToFulfil: toFulfil, ordersNeedReview: needReview, heldReviews: held, newMessages: msgs, newTradeEnquiries: trade,
    uncountedProducts: uncounted,
    planOverdue: planRows.filter((r) => r.due_on < asOf), planDue: planRows.filter((r) => r.due_on >= asOf),
    creators: { prospects: cs.filter((c) => c.status === "prospect" || c.status === "contacted").length, agreed: cs.filter((c) => c.status === "agreed").length, active: cs.filter((c) => c.status === "active").length },
    subscribers: subs, waitlist,
    vat,
    ai: { spentPence: ((usage.data ?? []) as { cost_pence: number }[]).reduce((a, r) => a + r.cost_pence, 0), capPence: ((cap.data ?? []) as { monthly_cap_pence: number }[])[0]?.monthly_cap_pence ?? 0 },
    checkoutLive: Boolean(env.STRIPE_SECRET_KEY),
    emailFailed: mailFailed, webhookFailed: hooksFailed,
  };
}
