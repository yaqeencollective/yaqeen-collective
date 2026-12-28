import type { AdminDb } from "../admin-route";
import { LIVE_ORDERS_FILTER } from "../orders-filter";
import { compareQuotes, type Quote } from "../outreach/crm";
import { withoutTest } from "../test-contact";
import { forecast, getCampaign, supplierPlan, type Row } from "../campaign";
import { runRulesReport, type Compose, type Report } from "./acquisition-agents";

/**
 * Rules-only workflows (no model, no cost, nothing sent) that give the existing agents their daily and weekly jobs. Each reads data we already hold,
 * degrades to a plain "nothing to report" when a table is empty or absent, and writes ONE report for the founder. They propose; they never contact
 * anyone, change data or spend. Wired through `RULES_WORKFLOWS` (handler key `${agent}:${workflow}`) and registered in registry.ts.
 */
async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { try { const r = await q; return r.error ? [] : r.data ?? []; } catch { return []; } }
const gbp = (p: number) => `£${(p / 100).toFixed(2)}`;
const daysAgo = (n: number, now: Date) => new Date(now.getTime() - n * 86_400_000).toISOString();

type FollowUpOrg = { id: string; name: string; segment: string; status: string; next_action: string | null; next_action_on: string | null; updated_at: string };
/** One definition of "who is waiting for us", used by the daily workflow and by the Today screen so they can never disagree. */
export async function crmFollowups(db: AdminDb, now: Date): Promise<{ active: FollowUpOrg[]; due: FollowUpOrg[] }> {
  const today = now.toISOString().slice(0, 10);
  const active = await soft<FollowUpOrg>(db.from("crm_organisations").select("id,name,segment,status,next_action,next_action_on,updated_at").in("status", ["qualified", "contacted", "replied", "meeting", "quoted"]).limit(500));
  const due = active.filter((o) => (o.next_action_on && o.next_action_on <= today) || o.status === "replied" || (o.status === "contacted" && o.updated_at < daysAgo(7, now)));
  return { active, due };
}

/** wholesale:crm_followups (daily): who is waiting for us. Identifies; never writes to or emails anyone. */
export const composeFollowups: Compose = async (db, now) => {
  const { active: orgs, due } = await crmFollowups(db, now);
  const actions = due.slice(0, 12).map((o) => `${o.name} (${o.segment}, ${o.status}): ${o.status === "replied" ? "they replied, a response is owed" : o.next_action ?? "follow up (nothing sent for 7+ days)"}`);
  return { title: `CRM follow-ups: ${due.length} need attention`, summary: `${orgs.length} active prospects, ${due.length} need a follow-up or a reply. Nothing has been sent; drafts need your approval.`, facts: { active: orgs.length, due: due.map((o) => ({ name: o.name, status: o.status, segment: o.segment, nextActionOn: o.next_action_on })) }, actions };
};

/** supplier:supplier_watch (daily): supplier records, quotes and enquiries waiting. */
export const composeSupplierWatch: Compose = async (db) => {
  const sup = await soft<{ id: string; name: string; status: string; country: string | null }>(db.from("suppliers").select("id,name,status,country").limit(200));
  const quotes = await soft<{ supplier_id: string }>(db.from("supplier_quotes").select("supplier_id").limit(500));
  const waiting = await soft<{ title: string }>(db.from("ai_approvals").select("title").eq("status", "proposed").in("agent_key", ["supplier"]).limit(50));
  const quoted = new Set(quotes.map((q) => q.supplier_id));
  const noQuote = sup.filter((s) => !quoted.has(s.id));
  return { title: `Supplier watch: ${sup.length} suppliers, ${quotes.length} quotes`, summary: `${sup.length} suppliers on file, ${noQuote.length} with no quote yet, ${waiting.length} supplier draft${waiting.length === 1 ? "" : "s"} awaiting your approval. Prices, stock and lead times are never assumed: a supplier counts as comparable only once a real quote is recorded.`, facts: { suppliers: sup.map((s) => ({ name: s.name, status: s.status, country: s.country, hasQuote: quoted.has(s.id) })), awaiting: waiting.map((w) => w.title) }, actions: [...waiting.map((w) => `Review and approve or change: ${w.title}`), ...noQuote.slice(0, 5).map((s) => `Request a written quote from ${s.name}`)] };
};

/** supplier:quote_comparison (weekly): ranks RECORDED supplier quotes by landed cost per product at a planning quantity. Only real quotes count; nothing here is an estimate. */
export const composeQuoteComparison: Compose = async (db) => {
  const sup = await soft<{ id: string; name: string }>(db.from("suppliers").select("id,name").limit(200));
  const qs = await soft<{ supplier_id: string; product_handle: string | null; currency: string; unit_price_minor: number; moq: number; shipping_minor: number; duty_bps: number; other_minor: number; fx_to_gbp: number; lead_time_days: number | null; sample_status: string; quote_source: string }>(db.from("supplier_quotes").select("*").limit(500));
  if (!qs.length) return { title: "Supplier quotes: none recorded yet", summary: `No supplier quote is recorded, so no price comparison is possible. ${sup.length} suppliers are on file. Any price you see elsewhere is an estimate, not a quote.`, facts: { suppliers: sup.length, quotes: 0 }, actions: ["Approve and send supplier enquiries asking for a written price list, MOQ, shipping and lead time (Admin > Outreach), then record each reply as a quote."] };
  const name = new Map(sup.map((s) => [s.id, s.name])); const byProduct = new Map<string, Quote[]>();
  for (const q of qs) { const k = q.product_handle ?? "unspecified"; const row: Quote = { supplier: name.get(q.supplier_id) ?? "Unknown", currency: q.currency, unitMinor: q.unit_price_minor, moq: q.moq, shippingMinor: q.shipping_minor, dutyBps: q.duty_bps, otherMinor: q.other_minor, fxToGbp: Number(q.fx_to_gbp), leadDays: q.lead_time_days, sampleApproved: q.sample_status === "approved", source: q.quote_source }; byProduct.set(k, [...(byProduct.get(k) ?? []), row]); }
  const out = [...byProduct].map(([product, quotes]) => { const qty = Math.max(...quotes.map((x) => x.moq)); return { product, qty, ...compareQuotes(quotes, qty) }; });
  return { title: `Supplier quotes: ${qs.length} recorded across ${out.length} product${out.length === 1 ? "" : "s"}`, summary: out.map((o) => `${o.product}: ${o.ranked.length ? `best landed ${gbp(o.ranked[0].landedPence)} a unit at ${o.qty} units (${o.ranked[0].supplier})` : "no quote usable"}`).join("; ") + ". All figures are from recorded quotes.", facts: { comparison: out }, actions: out.filter((o) => o.ranked.length).map((o) => `${o.product}: ${o.ranked[0].supplier} is cheapest landed at ${gbp(o.ranked[0].landedPence)} a unit${o.ranked[0].sampleApproved ? "" : " (sample not yet approved)"}`) };
};

/** insights:waitlist_demand (daily): demand by colour, size and source, and the recommended order quantities. */
export const composeWaitlistDemand: Compose = async (db) => {
  const rows = withoutTest(await soft<Row>(db.from("waitlist_entries").select("purchase_intent,colour,size,height_cm,source,utm,ref_code,consent,status,email").eq("campaign", "winter-drop").is("erased_at", null).limit(5000)));
  const c = getCampaign("winter-drop"); if (!c) throw new Error("Campaign not found.");
  if (!rows.length) return { title: "Waiting list: no registrations yet", summary: "No Winter Collection registrations are recorded yet (the form is closed on Production until the privacy notice is approved).", facts: { registrations: 0 }, actions: ["Approve the privacy notice and business details so registration can open."] };
  const f = forecast(rows, c); const p = supplierPlan(f, { conversionPct: 30, bufferPct: 10 });
  const strong = f.intent.definite;
  const top = (m: Record<string, number>) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} (${n})`).join(", ") || "none";
  return { title: `Waiting list: ${f.unique} people, top colour ${top(f.byColour).split(" (")[0]}`, summary: `${f.unique} unique registrations, ${f.withMarketingConsent} with marketing consent. Colours: ${top(f.byColour)}. Sizes: ${top(f.bySize)}. Sources: ${top(f.bySource)}. Said "yes, definitely" to securing one early: ${strong} (maybe ${f.intent.maybe}, prefer to wait ${f.intent.wait}, no answer ${f.intent.unanswered}). At an assumed 30% buying share plus 10% buffer, about ${p.units} units; this is a planning scenario, not a forecast.`, facts: { registrations: f.registrations, unique: f.unique, byColour: f.byColour, bySize: f.bySize, bySource: f.bySource, intent: f.intent, strongUnits: p.strongUnits, plan: { conversionPct: 30, bufferPct: 10, units: p.units, perColour: p.perColour } }, actions: [`Choose the buying share and enter a real supplier quote in the dashboard to turn ${p.units} units into a cost.`] };
};

/** operations:site_health (daily): fetches our own public pages and reports status and speed; counts failed agent runs. */
export const composeSiteHealth: Compose = async (db, now) => {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com").replace(/\/$/, "");
  // Only real public pages. (/shipping does not exist, the page is /pages/shipping; /pages/privacy is hidden until the notice is approved, so it must not be checked yet.)
  const paths = ["/", "/shop", "/cart", "/pages/shipping", "/pages/faq"];
  const checks = await Promise.all(paths.map(async (p) => { const t0 = Date.now(); try { const r = await fetch(base + p, { redirect: "follow", signal: AbortSignal.timeout(8000) }); return { path: p, status: r.status, ms: Date.now() - t0 }; } catch { return { path: p, status: 0, ms: Date.now() - t0 }; } }));
  const failedRuns = await soft<{ agent_key: string }>(db.from("ai_runs").select("agent_key").eq("status", "failed").gte("created_at", daysAgo(1, now)).limit(100));
  const bad = checks.filter((c) => c.status === 0 || c.status >= 400); const slow = checks.filter((c) => c.ms > 3000 && !bad.includes(c));
  return { title: bad.length ? `Site health: ${bad.length} page${bad.length === 1 ? "" : "s"} failing` : `Site health: all ${checks.length} pages up`, summary: `${checks.length - bad.length} of ${checks.length} public pages answered normally${slow.length ? `, ${slow.length} slowly` : ""}. ${failedRuns.length} agent run${failedRuns.length === 1 ? "" : "s"} failed in the last day. A page answering 200 does not prove checkout works; checkout stays closed until Stripe is verified.`, facts: { checks, failedRuns: failedRuns.length }, actions: [...bad.map((c) => `${c.path} returned ${c.status || "no answer"}: check the latest deployment`), ...slow.map((c) => `${c.path} took ${c.ms} ms`)] };
};

/** finance:profit_snapshot (weekly): paid orders, revenue and refunds from our own data. No costs are invented; margin shows only where a product cost exists. */
export const composeProfitSnapshot: Compose = async (db, now) => {
  const orders = await soft<{ total_pence: number; shipping_pence: number; discount_pence: number; refunded_pence: number; payment_status: string; paid_at: string | null }>(
    db.from("orders").select("total_pence,shipping_pence,discount_pence,refunded_pence,payment_status,paid_at").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).gte("created_at", daysAgo(30, now)).limit(2000));
  const rev = orders.reduce((a, o) => a + (o.total_pence || 0), 0), ref = orders.reduce((a, o) => a + (o.refunded_pence || 0), 0), disc = orders.reduce((a, o) => a + (o.discount_pence || 0), 0);
  return { title: `Profit snapshot: ${orders.length} paid orders in 30 days`, summary: orders.length ? `${orders.length} paid orders, ${gbp(rev)} taken, ${gbp(ref)} refunded, ${gbp(disc)} discounts. Net of refunds ${gbp(rev - ref)}. Product costs and shipping costs are shown only where recorded; no profit figure is stated without them.` : "No paid live orders in the last 30 days (checkout is closed until Stripe, stock and legal checks pass). Nothing to analyse yet.", facts: { orders: orders.length, revenuePence: rev, refundedPence: ref, discountPence: disc }, actions: orders.length ? [] : ["Record real product costs so margin can be calculated when orders begin."] };
};

/** operations:purchasing_plan (weekly): stock that is low, and the order plan implied by the waiting list. Recommends; never orders. */
export const composePurchasingPlan: Compose = async (db, now) => {
  const vars = await soft<{ title: string; inventory_quantity: number | null; product_id: string }>(db.from("product_variants").select("title,inventory_quantity,product_id").limit(2000));
  const low = vars.filter((v) => (v.inventory_quantity ?? 0) <= 2);
  const demand = await composeWaitlistDemand(db, now);
  const rr = await soft<{ product_title: string | null; product_handle: string | null; colour: string | null; size: string | null }>(db.from("waitlist_entries").select("product_title,product_handle,colour,size").eq("kind", "product").is("campaign", null).eq("status", "active").limit(5000));
  const rb: Record<string, number> = {}; for (const r of rr) { const k = [r.product_title ?? r.product_handle ?? "Unknown", r.colour, r.size].filter(Boolean).join(" / "); rb[k] = (rb[k] ?? 0) + 1; }
  const restock = Object.entries(rb).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { title: `Purchasing: ${low.length} variants at 2 or fewer`, summary: `${low.length} of ${vars.length} variants have 2 or fewer counted units. ${demand.summary} The £300 stock budget is a ceiling, not an approval: each order needs your approval of that specific order.`, facts: { lowStock: low.slice(0, 40).map((v) => ({ title: v.title, units: v.inventory_quantity })), demand: demand.facts, restockRequests: restock }, actions: [...restock.map(([k, n]) => `Customers asked to be told when available: ${k} (${n})`), ...low.slice(0, 5).map((v) => `Restock decision: ${v.title}`), ...demand.actions] };
};

/** founder:founder_briefing (weekly): one prioritised page from the other modules' own data. Rules only, £0; it ranks decisions, it never acts. */
export const composeFounderBriefing: Compose = async (db, now) => {
  const [approvals, drafts, ship, review, orders7, low] = await Promise.all([
    soft<{ agent_key: string }>(db.from("ai_approvals").select("agent_key").eq("status", "proposed").limit(300)),
    soft<{ id: string }>(db.from("crm_drafts").select("id").eq("status", "pending").limit(200)),
    soft<{ order_number: number }>(db.from("orders").select("order_number").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded"]).in("fulfilment_status", ["unfulfilled", "packed"]).limit(100)),
    soft<{ order_number: number }>(db.from("orders").select("order_number").or(LIVE_ORDERS_FILTER).eq("needs_review", true).limit(100)),
    soft<{ total_pence: number; refunded_pence: number }>(db.from("orders").select("total_pence,refunded_pence").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded", "refunded"]).gte("created_at", daysAgo(7, now)).limit(2000)),
    soft<{ inventory_quantity: number | null }>(db.from("product_variants").select("inventory_quantity").limit(2000)),
  ]);
  const fu = await crmFollowups(db, now); const wl = await composeWaitlistDemand(db, now);
  const rev = orders7.reduce((a, o) => a + (o.total_pence || 0) - (o.refunded_pence || 0), 0); const lowN = low.filter((v) => (v.inventory_quantity ?? 0) <= 2).length;
  const ranked: [number, string][] = [
    [ship.length ? 100 : 0, `Pack and send ${ship.length} paid order${ship.length === 1 ? "" : "s"} (Admin > Orders)`],
    [review.length ? 95 : 0, `Check ${review.length} order${review.length === 1 ? "" : "s"} flagged for review (Admin > Orders)`],
    [fu.due.some((o) => o.status === "replied") ? 90 : 0, `${fu.due.filter((o) => o.status === "replied").length} prospect(s) replied: a response is owed (Admin > Outreach)`],
    [drafts.length ? 80 : 0, `Approve or change ${drafts.length} outreach draft${drafts.length === 1 ? "" : "s"} (Admin > Outreach)`],
    [approvals.length ? 60 : 0, `Review ${approvals.length} agent proposal${approvals.length === 1 ? "" : "s"} (Admin > Agents)`],
    [fu.due.length ? 55 : 0, `${fu.due.length} prospect follow-up${fu.due.length === 1 ? "" : "s"} due (Admin > Outreach)`],
    [wl.facts.registrations ? 50 : 0, `Waiting list: ${wl.summary}`],
    [lowN ? 40 : 0, `${lowN} variant${lowN === 1 ? "" : "s"} at 2 units or fewer: decide restocks within the £300 ceiling (Admin > Stock)`],
  ];
  const actions = ranked.filter(([w]) => w > 0).sort((a, b) => b[0] - a[0]).map(([, t]) => t).slice(0, 8);
  return { title: `Founder briefing: ${actions.length} thing${actions.length === 1 ? "" : "s"} for you`, summary: `Last 7 days: ${orders7.length} paid orders, net ${gbp(rev)}. ${actions.length ? `Top priority: ${actions[0]}.` : "Nothing needs a decision this week."}`, facts: { orders7: orders7.length, netPence7: rev, toShip: ship.length, drafts: drafts.length, approvals: approvals.length, followUpsDue: fu.due.length, lowStock: lowN }, actions: actions.length ? actions : ["Nothing needs a decision this week."] };
};

/** seo:seo_opportunities (weekly): a technical check of our own public pages (title, description, headings, canonical, structured data, sitemap, robots). No model, no cost. */
export const composeSeoAudit: Compose = async () => {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://yaqeencollective.com").replace(/\/$/, "");
  const pages = ["/", "/shop", "/winter-drop", "/community", "/pages/shipping", "/pages/faq"];
  const issues: string[] = []; let ok = 0;
  const get = async (p: string) => { try { const r = await fetch(base + p, { redirect: "follow", signal: AbortSignal.timeout(8000) }); return { status: r.status, html: r.ok ? await r.text() : "" }; } catch { return { status: 0, html: "" }; } };
  for (const p of pages) {
    const { status, html } = await get(p);
    if (status !== 200) { issues.push(`${p}: answered ${status || "no response"}`); continue; }
    const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? ""; const desc = /<meta[^>]+name="description"[^>]+content="([^"]*)"/i.exec(html)?.[1] ?? "";
    const h1 = (html.match(/<h1[\s>]/gi) ?? []).length; const canon = /<link[^>]+rel="canonical"/i.test(html);
    const before = issues.length;
    if (!title) issues.push(`${p}: no page title`); else if (title.length > 65) issues.push(`${p}: title is ${title.length} characters (aim for 60 or fewer)`);
    if (!desc) issues.push(`${p}: no meta description`); else if (desc.length > 165) issues.push(`${p}: description is ${desc.length} characters (aim for 160 or fewer)`);
    if (h1 !== 1) issues.push(`${p}: ${h1} main headings (should be exactly 1)`);
    if (!canon) issues.push(`${p}: no canonical link`);
    if (issues.length === before) ok++;
  }
  const sm = await get("/sitemap.xml"); const rb = await get("/robots.txt");
  if (sm.status !== 200) issues.push(`/sitemap.xml answered ${sm.status || "no response"}`); if (rb.status !== 200) issues.push(`/robots.txt answered ${rb.status || "no response"}`);
  const hasProductLd = /application\/ld\+json/.test((await get("/shop")).html);
  if (!hasProductLd) issues.push("The shop page has no structured data (JSON-LD); product pages should carry Product schema for search results");
  return { title: issues.length ? `SEO: ${issues.length} thing${issues.length === 1 ? "" : "s"} to fix` : "SEO: technical checks all pass", summary: `${ok} of ${pages.length} public pages pass every on-page check. This is a technical check of our own site only; keyword and ranking data need Search Console, which is not connected.`, facts: { pages: pages.length, passing: ok, issues: issues.length }, actions: issues.slice(0, 12) };
};

/** reviews:review_summary (weekly): what the imported and collected reviews say, and what needs an owner reply. */
export const composeReviewSummary: Compose = async (db) => {
  const rv = await soft<{ rating: number; status: string; owner_reply: string | null; product_handle: string | null }>(db.from("reviews").select("rating,status,owner_reply,product_handle").limit(2000));
  const pub = rv.filter((r) => r.status === "published" || r.status === "approved"); const avg = pub.length ? pub.reduce((a, r) => a + r.rating, 0) / pub.length : 0;
  const low = pub.filter((r) => r.rating <= 3 && !r.owner_reply); const pending = rv.filter((r) => r.status === "pending");
  const by = new Map<string, number>(); for (const r of pub) by.set(r.product_handle ?? "store", (by.get(r.product_handle ?? "store") ?? 0) + 1);
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, n]) => `${h} (${n})`).join(", ") || "none";
  return { title: `Reviews: ${pub.length} published, ${low.length} low rating without a reply`, summary: `${pub.length} published reviews, average ${avg ? avg.toFixed(2) : "n/a"}. Most reviewed: ${top}. ${pending.length} waiting for moderation. Nothing is posted or changed.`, facts: { published: pub.length, average: Number(avg.toFixed(2)), pending: pending.length, lowUnanswered: low.length }, actions: [...(pending.length ? [`Moderate ${pending.length} pending review${pending.length === 1 ? "" : "s"} (Admin > Reviews)`] : []), ...(low.length ? [`Reply to ${low.length} review${low.length === 1 ? "" : "s"} rated 3 or lower`] : [])] };
};

/** retention:retention_plan (weekly): aggregate repeat-purchase opportunities from our own orders and restock requests. Names no one; never contacts anyone. */
export const composeRetentionPlan: Compose = async (db, now) => {
  const cu = await soft<{ orders_count: number; last_order_at: string | null }>(db.from("customers").select("orders_count,last_order_at").limit(5000));
  const interest = await soft<{ campaign: string | null }>(db.from("product_interest").select("campaign").limit(5000));
  const subs = await soft<{ status: string }>(db.from("subscribers").select("status").limit(5000));
  const once = cu.filter((c) => c.orders_count === 1 && c.last_order_at && c.last_order_at < daysAgo(30, now) && c.last_order_at > daysAgo(120, now));
  const repeat = cu.filter((c) => c.orders_count >= 2); const confirmed = subs.filter((s) => s.status === "confirmed" || s.status === "subscribed");
  const actions = [...(once.length ? [`${once.length} customer${once.length === 1 ? "" : "s"} bought once 30 to 120 days ago: a gentle follow-up is due (approval needed to send)`] : []), ...(interest.length ? [`${interest.length} restock or interest request${interest.length === 1 ? "" : "s"} are waiting for a product to return`] : [])];
  return { title: `Retention: ${cu.length} customers, ${repeat.length} repeat, ${once.length} due a follow-up`, summary: cu.length ? `${cu.length} customers on record, ${repeat.length} have ordered more than once, ${confirmed.length} agreed to marketing email. No message has been sent.` : "There are no customers on record yet, so there is nothing to retain. This fills in after the first real orders.", facts: { customers: cu.length, repeat: repeat.length, dueFollowUp: once.length, restockRequests: interest.length, marketingConsent: confirmed.length }, actions };
};

/** affiliate:partner_monitor (weekly): creators, commission owed and anything unprofitable. Calculations only. */
export const composePartnerMonitor: Compose = async (db) => {
  const cr = await soft<{ status: string; commission_bps: number | null }>(db.from("creators").select("status,commission_bps").limit(1000));
  const ce = await soft<{ status: string; amount_pence: number }>(db.from("commission_entries").select("status,amount_pence").limit(5000));
  const owed = ce.filter((c) => c.status === "pending" || c.status === "approved").reduce((a, c) => a + (c.amount_pence || 0), 0);
  const active = cr.filter((c) => c.status === "active");
  return { title: `Partners: ${active.length} active, ${gbp(owed)} commission owed`, summary: cr.length ? `${cr.length} partners on file, ${active.length} active. Commission owed or pending: ${gbp(owed)}. No payment is made by this workflow.` : "No creator or affiliate partner is on file yet. Add partners in Admin > Growth, or approve outreach drafts to start the pipeline.", facts: { partners: cr.length, active: active.length, commissionOwedPence: owed }, actions: owed ? [`Review ${gbp(owed)} of commission before paying anyone (you approve every payment)`] : [] };
};

/** ramadan:readiness (weekly): honest countdown to Ramadan and Eid 2027 with the preparation steps that fall due. Dates are astronomical estimates; the start depends on moon sighting. */
export const composeRamadanReadiness: Compose = async (db, now) => {
  const dates = [["Ramadan 1448 begins (expected)", "2027-02-08"], ["Eid al-Fitr (expected)", "2027-03-10"], ["Eid al-Adha (expected)", "2027-05-17"]] as const;
  const days = (d: string) => Math.ceil((Date.parse(d + "T00:00:00Z") - now.getTime()) / 86_400_000);
  const ramadan = days(dates[0][1]);
  const prods = await soft<{ handle: string; title: string; lifecycle: string; purchasable: boolean }>(db.from("products").select("handle,title,lifecycle,purchasable").eq("status", "active").limit(300));
  const buyable = prods.filter((p) => p.purchasable && p.lifecycle === "live");
  const steps: [number, string][] = [[75, "Decide Ramadan and Eid gift lines and confirm supplier lead times (a new supplier order must land before the dates below)"], [45, "Place any approved supplier orders so stock arrives before Ramadan"], [30, "Photograph and publish Ramadan and gifting pages; prepare partner and masjid outreach drafts"], [14, "Start the Ramadan content series; last chance to order for delivery before Ramadan"], [0, "Ramadan begins: confirm delivery cut-off dates are shown"]];
  const due = steps.filter(([t]) => ramadan <= t).map(([, s]) => s);
  return { title: `Ramadan 2027: ${ramadan > 0 ? `${ramadan} days to go` : "now"}`, summary: `${dates.map(([n, d]) => `${n}: ${d} (${days(d)} days)`).join("; ")}. Dates are estimates and depend on moon sighting. ${buyable.length} products are live and purchasable today.`, facts: { daysToRamadan: ramadan, liveProducts: buyable.length }, actions: due.slice(0, 6) };
};

export const RULES_WORKFLOWS: Record<string, Compose> = {
  "wholesale:crm_followups": composeFollowups, "supplier:supplier_watch": composeSupplierWatch, "insights:waitlist_demand": composeWaitlistDemand,
  "operations:site_health": composeSiteHealth, "finance:profit_snapshot": composeProfitSnapshot, "operations:purchasing_plan": composePurchasingPlan, "founder:founder_briefing": composeFounderBriefing, "supplier:quote_comparison": composeQuoteComparison,
  "seo:seo_opportunities": composeSeoAudit, "reviews:review_summary": composeReviewSummary, "retention:retention_plan": composeRetentionPlan, "affiliate:partner_monitor": composePartnerMonitor, "ramadan:readiness": composeRamadanReadiness,
};
export type { Report };
export const runRulesWorkflow = (db: AdminDb, agent: string, workflow: string, trigger: "manual" | "schedule", now = new Date()) => runRulesReport(db, agent, trigger, RULES_WORKFLOWS[`${agent}:${workflow}`], now, true);
