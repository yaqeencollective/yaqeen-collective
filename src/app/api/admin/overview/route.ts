import { withoutTest } from "@/lib/test-contact";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-route";
import { loadSalesForMonitor, loadVatConfig } from "@/lib/vat-data";
import { assess } from "@/lib/vat-monitor";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { crmFollowups } from "@/lib/agents/rules-workflows";
import { forecast, getCampaign, type Row } from "@/lib/campaign";

const DAY = 86_400_000;

/**
 * Founder overview: real counts from the database only. Anything the system does not measure (visitors, conversion, ad spend) is NOT
 * invented: the `unavailable` list says so, and the dashboard shows it as "not tracked".
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const since30 = new Date(Date.now() - 30 * DAY).toISOString();
    const [orders, review, unfulfilled, variants, incoming, waitlist, subs, msgs, whole, integrity, products, mailFailed, mailQueued, hooksFailed] = await Promise.all([
      db.from("orders").select("id,total_pence,refunded_pence,payment_status,created_at,order_number,items").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).gte("created_at", since30).limit(5000),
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
    const paid = (orders.data ?? []) as { id: string; total_pence: number; refunded_pence: number; payment_status: string; created_at: string; items: { preorder?: unknown } | null }[];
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
    // Sales panels: today, 7 days, 30 days (net of refunds), paid pre-orders, order value, and what sells by product, colour and size. Test sessions are already excluded by LIVE_ORDERS_FILTER.
    const startToday = new Date(); startToday.setUTCHours(0, 0, 0, 0); const net = (o: { total_pence: number; refunded_pence: number }) => o.total_pence - (o.refunded_pence ?? 0);
    const inWin = (ms: number) => paid.filter((o) => Date.parse(o.created_at) >= ms);
    const win = (rows: typeof paid) => ({ orders: rows.length, netPence: rows.reduce((a, o) => a + net(o), 0) });
    const ids = paid.map((o) => o.id).slice(0, 500);
    const itemRows = ids.length ? (((await db.from("order_items").select("title,variant_title,quantity,unit_pence").in("order_id", ids).limit(5000)).data ?? []) as { title: string; variant_title: string | null; quantity: number; unit_pence: number }[]) : [];
    const tally = (f: (r: { title: string; variant_title: string | null }) => string | null) => { const m: Record<string, number> = {}; for (const r of itemRows) { const k = f(r); if (k) m[k] = (m[k] ?? 0) + r.quantity; } return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5); };
    const expRows = await (async () => { try { const r = await db.from("expenses").select("amount_pence,status,paid_on").eq("status", "active").limit(500); return r.error ? [] : ((r.data ?? []) as { amount_pence: number }[]); } catch { return []; } })();
    const sales = {
      today: win(inWin(startToday.getTime())), week: win(inWin(Date.now() - 7 * DAY)), month: win(paid),
      preorders: paid.filter((o) => o.items && typeof o.items === "object" && "preorder" in o.items).length,
      aovPence: paid.length ? Math.round(gross / paid.length) : null,
      topProducts: tally((r) => r.title), topVariants: tally((r) => (r.variant_title && r.variant_title !== "Default" ? `${r.title}: ${r.variant_title}` : null)),
      recurringCostsPence: expRows.reduce((a, e) => a + (e.amount_pence || 0), 0),
    };
    // Today: work the agents have prepared and the opportunities they found, read from the same tables the other admin pages use. Each piece degrades to empty.
    const soft = async <T,>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> => { try { const r = await q; return r.error ? [] : r.data ?? []; } catch { return []; } };
    const now = new Date();
    const [approvalRows, draftRows, runRows, followups, wlRows, supRows, quoteRows, restockRows] = await Promise.all([
      soft<{ id: string; agent_key: string; kind: string; title: string; created_at: string }>(db.from("ai_approvals").select("id,agent_key,kind,title,created_at").eq("status", "proposed").order("created_at", { ascending: false }).limit(200)),
      soft<{ id: string }>(db.from("crm_drafts").select("id").eq("status", "pending").limit(200)),
      soft<{ id: string; agent_key: string; status: string; summary: string | null; started_at: string }>(db.from("ai_runs").select("id,agent_key,status,summary,started_at").order("started_at", { ascending: false }).limit(6)),
      crmFollowups(db, now).catch(() => ({ active: [], due: [] })),
      soft<Row>(db.from("waitlist_entries").select("purchase_intent,colour,size,height_cm,source,utm,ref_code,consent,status,email").eq("campaign", "winter-drop").is("erased_at", null).limit(5000)).then((r) => withoutTest(r)),
      soft<{ id: string }>(db.from("suppliers").select("id").limit(200)),
      soft<{ supplier_id: string }>(db.from("supplier_quotes").select("supplier_id").limit(500)),
      soft<{ product_title: string | null; product_handle: string | null; colour: string | null; size: string | null }>(db.from("waitlist_entries").select("product_title,product_handle,colour,size").eq("kind", "product").is("campaign", null).eq("status", "active").limit(5000)),
    ]);
    const restockBy: Record<string, number> = {}; for (const r of restockRows) { const k = [r.product_title ?? r.product_handle ?? "Unknown", r.colour, r.size].filter(Boolean).join(" / "); restockBy[k] = (restockBy[k] ?? 0) + 1; }
    const byAgent: Record<string, number> = {}; for (const a of approvalRows) byAgent[a.agent_key] = (byAgent[a.agent_key] ?? 0) + 1;
    const camp = getCampaign("winter-drop"); const fc = camp && wlRows.length ? forecast(wlRows, camp) : null;
    const top = (m: Record<string, number> | undefined) => Object.entries(m ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const work = {
      approvals: { count: approvalRows.length, duplicates: (() => { const seen = new Set<string>(); let n = 0; for (const a of [...approvalRows].reverse()) { const k = `${a.agent_key}|${a.title}`; if (seen.has(k)) n++; else seen.add(k); } return n; })(), byAgent, newest: approvalRows.slice(0, 5).map((a) => ({ id: a.id, agent: a.agent_key, title: a.title })) },
      outreach: { draftsPending: draftRows.length, followUpsDue: followups.due.length, activeProspects: followups.active.length, due: followups.due.slice(0, 5).map((o) => ({ name: o.name, segment: o.segment, status: o.status })) },
      winter: { strongIntent: fc?.intent.definite ?? 0, registrations: fc?.unique ?? 0, withConsent: fc?.withMarketingConsent ?? 0, topColours: top(fc?.byColour), topSizes: top(fc?.bySize), topSources: top(fc?.bySource) },
      suppliers: { count: supRows.length, quotes: quoteRows.length },
      restock: { requests: restockRows.length, top: Object.entries(restockBy).sort((a, b) => b[1] - a[1]).slice(0, 5) },
      recentRuns: runRows.map((r) => ({ id: r.id, agent: r.agent_key, status: r.status, summary: r.summary, at: r.started_at })),
    };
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
      vat, work, sales,
      systems: { emailFailed: mailFailed.count ?? 0, emailQueued: mailQueued.count ?? 0, webhookFailed: hooksFailed.count ?? 0 },
      unavailable: ["Website visitors and conversion rate (analytics is not switched on)", "Advertising spend and return (no ad accounts connected)", "Profit per order (needs supplier costs entered under Ramadan Launch)"],
    });
  });
}
