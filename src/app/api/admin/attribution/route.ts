import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-route";
import { attributionReport, type EventRow, type OrderRow, type TouchRow } from "@/lib/attribution";
import { addMonthsClamped, occurrences } from "@/lib/finance/expenses";
import { fromRow as expenseFromRow } from "@/lib/finance/expenses";
import { creatorPerformance, creditable } from "@/lib/referral";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

const today = () => new Date().toISOString().slice(0, 10);
const day = (n: number) => new Date(Date.parse(`${today()}T00:00:00Z`) - (n - 1) * 86_400_000).toISOString().slice(0, 10);
const MARKETING = new Set(["marketing", "advertising", "gifting"]);

/**
 * Where sales come from. Revenue is read ONLY from paid, non-test Stripe orders; browser events supply traffic and funnel counts. Read-only.
 * The report states its own limits (consent, tagging) so the numbers are never read as exact.
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const range = new URL(req.url).searchParams.get("range");
    const days = range === "90d" ? 90 : range === "12m" ? 365 : 30;
    const from = days === 365 ? addMonthsClamped(today(), -12) : day(days);
    const to = today();
    const [ev, ord, tch, exp, creators] = await Promise.all([
      db.from("analytics_events").select("session_id,name,utm_source,utm_medium,utm_campaign,utm_content,creator_ref,referrer,occurred_at").gte("occurred_at", `${from}T00:00:00Z`).limit(50_000),
      db.from("orders").select("id,total_pence,refunded_pence,payment_status,stripe_session_id,source,paid_at,created_at,creator_ref").or(LIVE_ORDERS_FILTER).gte("created_at", `${from}T00:00:00Z`).limit(20_000),
      db.from("attribution_touches").select("order_id,source,medium,campaign,utm_content,utm_term,creator_code").not("order_id", "is", null).limit(50_000),
      db.from("expenses").select("*").limit(5000),
      db.from("creators").select("code,commission_bps,status"),
    ]);
    const orders: OrderRow[] = ((ord.data ?? []) as Record<string, unknown>[]).map((o) => ({ id: String(o.id), total_pence: Number(o.total_pence ?? 0), refunded_pence: Number(o.refunded_pence ?? 0), payment_status: String(o.payment_status ?? ""), stripe_session_id: (o.stripe_session_id as string | null) ?? null, source: (o.source as string | null) ?? null, day: String(o.paid_at ?? o.created_at).slice(0, 10) }));
    const touches: TouchRow[] = ((tch.data ?? []) as Record<string, unknown>[]).map((t) => ({ order_id: String(t.order_id), source: t.source as string | null, medium: t.medium as string | null, campaign: t.campaign as string | null, content: t.utm_content as string | null, term: t.utm_term as string | null, creator_code: t.creator_code as string | null }));
    const expenses = ((exp.data ?? []) as Record<string, unknown>[]).map(expenseFromRow);
    const marketingPence = expenses.filter((e) => MARKETING.has(e.category)).reduce((s, e) => s + occurrences(e, from, to).length * e.amountPence, 0);
    const list = ((creators.data ?? []) as { code: string; commission_bps: number | null; status: string }[]).filter(creditable);
    const refOrders = ((ord.data ?? []) as Record<string, unknown>[]).filter((o) => o.creator_ref && ["paid", "partially_refunded", "refunded"].includes(String(o.payment_status)) && !String(o.stripe_session_id ?? "").startsWith("cs_test_"))
      .map((o) => ({ creator_code: String(o.creator_ref), total_pence: Number(o.total_pence ?? 0), refunded_pence: Number(o.refunded_pence ?? 0) }));
    const commissionsPence = creatorPerformance(list, refOrders).reduce((s, c) => s + (c.commissionPence ?? 0), 0);
    const report = attributionReport((ev.data ?? []) as EventRow[], orders, touches, { marketingPence, commissionsPence });
    return NextResponse.json({ period: { from, to }, report, analyticsEvents: (ev.data ?? []).length, analyticsOn: process.env.NEXT_PUBLIC_ANALYTICS === "on" });
  });
}
