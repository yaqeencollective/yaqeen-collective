import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { discountStats, registrantDiscount, entriesCsv, forecast, inviteDraft, newToken, OPT_OUT, planningCsv, redemptionOpen, STATE_LABEL, parseCampaignSettings, type Campaign, type Row } from "@/lib/campaign";
import { parseSizeGuide } from "@/lib/size-guide";
import { parsePlan, planColour, purchasingPlan, supplierSheetCsv } from "@/lib/winter-inventory";
import { loadInventoryPlan, loadSizeGuide } from "@/lib/winter-config";
import { loadCampaign } from "@/lib/campaign-config";
import { submitDraft } from "@/lib/outreach/propose";
import type { Ctx } from "@/lib/outreach/gate";
import { SITE_BASE } from "@/lib/email-templates";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 5000;

/** Winter Drop (and later gift-box) waitlist for the founder. Admin only. Personal data is exported only through an audited call. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const u = new URL(req.url);
    const c = await loadCampaign(u.searchParams.get("campaign") ?? "winter-drop"); if (!c) return bad("Unknown campaign.");
    const { data: all, error } = await db.from("waitlist_entries").select("id,created_at,first_name,email,height_cm,size,colour,second_colour,consent,consent_version,status,source,utm,ref_code,retention_until,erased_at,redeemed_at,redeemed_order_id,purchase_intent").eq("campaign", c.key).order("created_at", { ascending: false }).limit(PAGE);
    if (error) return bad("Could not load the waitlist.", 500);
    const rows = (all ?? []) as (Row & Record<string, unknown>)[];
    const f = forecast(rows, c);
    const exp = u.searchParams.get("export");
    if (exp === "planning") { await audit(db, userId, "winter_drop.export_planning", c.key, { rows: rows.length }); return new NextResponse(planningCsv(f, c), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${c.key}-order-planning.csv"` } }); }
    if (exp === "full") { await audit(db, userId, "winter_drop.export_full", c.key, { rows: rows.length }); return new NextResponse(entriesCsv(rows.filter((r) => !r.erased_at)), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${c.key}-registrations.csv"` } }); }
    const id = u.searchParams.get("id");
    if (id) {
      if (!UUID.test(id)) return bad("Invalid entry.");
      const [{ data: ev }, { data: drafts }] = await Promise.all([db.from("waitlist_events").select("kind,note,actor,created_at").eq("entry_id", id).order("created_at"), db.from("crm_drafts").select("id,status,subject,created_at").eq("framework", `waitlist:${c.key}`).order("created_at", { ascending: false }).limit(50)]);
      await audit(db, userId, "winter_drop.view", id);
      return NextResponse.json({ events: ev ?? [], drafts: drafts ?? [] });
    }
    // Conversion and revenue: redeemed early-access orders, and registrants who later paid for the campaign product (matched by email, labelled as such).
    let boughtLater = 0, redeemedOrders = 0, revenuePence = 0, matchedRevenuePence = 0;
    if (c.productHandle) {
      const emails = new Set(rows.filter((r) => !r.erased_at && r.status !== "removed").map((r) => r.email));
      const [{ data: prod }, { data: orders }] = await Promise.all([db.from("products").select("id").eq("handle", c.productHandle).maybeSingle(), db.from("orders").select("id,email,total_pence,refunded_pence,created_at,items").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded"]).limit(5000)]);
      const { data: vars } = prod ? await db.from("product_variants").select("id").eq("product_id", prod.id) : { data: [] as { id: string }[] };
      const vset = new Set((vars ?? []).map((v: { id: string }) => v.id));
      const { data: oi } = vset.size ? await db.from("order_items").select("order_id,variant_id").in("variant_id", [...vset]).limit(10000) : { data: [] as { order_id: string; variant_id: string }[] };
      const campaignOrders = new Set((oi ?? []).map((x: { order_id: string }) => x.order_id));
      const buyers = new Set<string>();
      for (const o of (orders ?? []) as { id: string; email: string | null; total_pence: number; refunded_pence: number; items: { earlyAccess?: unknown } | null }[]) {
        const net = o.total_pence - (o.refunded_pence ?? 0);
        if (o.items && typeof o.items === "object" && "earlyAccess" in o.items) { redeemedOrders++; revenuePence += net; }
        if (campaignOrders.has(o.id) && o.email && emails.has(o.email.toLowerCase())) { buyers.add(o.email.toLowerCase()); matchedRevenuePence += net; }
      }
      boughtLater = buyers.size;
    }
    // Size guide (full draft view for the founder) and the purchasing plan. Allocations come from migration 032's ledger when it exists; before that they are zero.
    const sizeGuide = await loadSizeGuide(); const plan = await loadInventoryPlan();
    const { data: caps } = await db.from("preorder_capacity").select("allocated,capacity,product_variants(title)").limit(500);
    const allocByColour: Record<string, number> = {}; const bySize: Record<string, Record<string, number>> = {};
    for (const x of ((caps ?? []) as unknown as { allocated: number; product_variants: { title: string } | { title: string }[] | null }[])) {
      const t = (Array.isArray(x.product_variants) ? x.product_variants[0]?.title : x.product_variants?.title) ?? ""; const col = planColour(t); const size = t.split("/").pop()?.trim() ?? "";
      if (col) { allocByColour[col] = (allocByColour[col] ?? 0) + x.allocated; (bySize[col] ??= {})[size] = x.allocated; }
    }
    const strongByColour: Record<string, number> = {}; for (const [col, m] of Object.entries(f.strongGrid)) strongByColour[col] = Object.values(m).reduce((a, n) => a + n, 0);
    const planRows = purchasingPlan(plan, allocByColour, f.byColour, strongByColour);
    const { data: inv } = await db.from("waitlist_entries").select("invite_token_hash,redeem_expires_at,redeemed_at").eq("campaign", c.key).limit(PAGE);
    const discount = discountStats(((inv ?? []) as { invite_token_hash: string | null; redeem_expires_at: string | null; redeemed_at: string | null }[]).map((r) => ({ invite_issued: !!r.invite_token_hash, redeem_expires_at: r.redeem_expires_at, redeemed_at: r.redeemed_at })), c);
    // Registration reward codes: issued, redeemed, still open, conversion and the revenue of the orders that used one (net of refunds).
    const { data: codes } = await db.from("waitlist_entries").select("discount_code,discount_pence,discount_redeemed_at,discount_order_id").eq("campaign", c.key).not("discount_code", "is", null).limit(PAGE);
    const used = ((codes ?? []) as { discount_pence: number | null; discount_redeemed_at: string | null; discount_order_id: string | null }[]).filter((r) => r.discount_redeemed_at);
    let codeRevenue = 0; const orderIds = used.map((r) => r.discount_order_id).filter((x): x is string => !!x);
    if (orderIds.length) { const { data: os } = await db.from("orders").select("total_pence,refunded_pence").in("id", orderIds); for (const o of (os ?? []) as { total_pence: number; refunded_pence: number | null }[]) codeRevenue += o.total_pence - (o.refunded_pence ?? 0); }
    const rd = registrantDiscount(c);
    const registrantCodes = { enabled: rd.enabled, pence: rd.pence, issued: (codes ?? []).length, redeemed: used.length, outstanding: (codes ?? []).length - used.length, conversionPct: (codes ?? []).length ? Math.round((used.length / (codes ?? []).length) * 1000) / 10 : null, revenuePence: codeRevenue, savingPence: used.reduce((a, r) => a + (r.discount_pence ?? 0), 0) };
    const extra = { discount, registrantCodes, sizeGuide, plan: { config: plan, rows: planRows, supplierCsv: supplierSheetCsv(planRows, bySize) } };
    const due = rows.filter((r) => !r.erased_at && r.retention_until && String(r.retention_until) <= new Date().toISOString().slice(0, 10) && r.status !== "converted").length;
    return NextResponse.json({ campaign: { key: c.key, title: c.title, public: c.public, registrationOpen: c.registrationOpen, redemptionEnabled: c.redemptionEnabled, redemptionOpen: redemptionOpen(c), state: c.state, stateLabel: STATE_LABEL[c.state], showPrices: c.showPrices === true, preorderPence: c.preorderPence ?? null, earlyAccessPence: c.earlyAccessPence ?? null, standardPence: c.standardPence ?? null, startsAt: c.startsAt, endsAt: c.endsAt, earlyAccessDays: c.earlyAccessDays, allocationUnits: c.allocationUnits, perCustomerLimit: c.perCustomerLimit, countdownAt: c.countdownAt, datesConfirmed: c.datesConfirmed, retentionMonths: c.retentionMonths, registrantDiscountEnabled: rd.enabled, registrantDiscountPence: rd.pence },
      forecast: f, ...extra, conversion: { registrations: rows.length, boughtLater, ratePct: rows.length ? Math.round((boughtLater / rows.length) * 1000) / 10 : null, redeemedOrders, redeemedRevenuePence: revenuePence, matchedRevenuePence }, retentionDue: due,
      entries: rows.filter((r) => !r.erased_at).slice(0, 500).map((r) => ({ id: r.id, created_at: r.created_at, first_name: r.first_name, email: r.email, height_cm: r.height_cm, size: r.size, colour: r.colour, second_colour: r.second_colour, consent: r.consent, consent_version: r.consent_version, status: r.status, source: r.source, ref_code: r.ref_code, retention_until: r.retention_until })) });
  });
}

type Body = { action?: unknown; id?: unknown; campaign?: unknown };
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as Body | null; if (!b) return bad("Invalid request.");
    const c = (await loadCampaign(b.campaign ?? "winter-drop")) as Campaign | null; if (!c) return bad("Unknown campaign.");
    const act = String(b.action);
    const evt = (entry_id: string | null, kind: string, note: string) => db.from("waitlist_events").insert({ entry_id, campaign: c.key, kind, note, actor: `admin:${userId}` });
    if (act === "purge_due") {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await db.from("waitlist_entries").select("id").eq("campaign", c.key).is("erased_at", null).lte("retention_until", today).neq("status", "converted").limit(1000);
      const ids = (data ?? []).map((r: { id: string }) => r.id);
      for (const id of ids) { await db.from("waitlist_entries").update({ email: `erased-${id}@erased.invalid`, first_name: null, height_cm: null, second_colour: null, utm: null, ref_code: null, consent_text: null, invite_token_hash: null, unsubscribe_token_hash: null, status: "removed", erased_at: new Date().toISOString() }).eq("id", id); await evt(id, "retention_purge", "retention period ended"); }
      await audit(db, userId, "winter_drop.purge", c.key, { count: ids.length });
      return NextResponse.json({ ok: true, erased: ids.length });
    }
    const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null; if (!id) return bad("Choose an entry.");
    const { data: e } = await db.from("waitlist_entries").select("id,email,first_name,colour,size,height_cm,status,campaign,erased_at,consent").eq("id", id).maybeSingle();
    if (!e || e.campaign !== c.key || e.erased_at) return bad("Entry not found.", 404);
    if (act === "erase") {
      const { error } = await db.from("waitlist_entries").update({ email: `erased-${id}@erased.invalid`, first_name: null, height_cm: null, second_colour: null, utm: null, ref_code: null, consent_text: null, consent: false, invite_token_hash: null, unsubscribe_token_hash: null, status: "removed", erased_at: new Date().toISOString() }).eq("id", id);
      if (error) return bad("Could not erase.", 500);
      await evt(id, "erased", "erased on request or by the founder");
      await audit(db, userId, "winter_drop.erase", id);
      return NextResponse.json({ ok: true });
    }
    if (act === "unsubscribe") {
      await db.from("waitlist_entries").update({ status: "unsubscribed", consent: false }).eq("id", id);
      await evt(id, "consent_withdrawn", "unsubscribed by the founder at the person's request");
      await audit(db, userId, "winter_drop.unsubscribe", id);
      return NextResponse.json({ ok: true });
    }
    if (act === "draft_invite") {
      if (e.status !== "active" && e.status !== "notified") return bad("This person is not eligible for an email.");
      // Include a private link only when redemption is genuinely open; the token is single use and expires.
      let link: string | null = null;
      if (redemptionOpen(c)) {
        const t = newToken(); const exp = new Date(Date.now() + c.inviteValidDays * 86_400_000).toISOString();
        const { error } = await db.from("waitlist_entries").update({ invite_token_hash: t.hash, redeem_expires_at: exp, redeem_started_at: null }).eq("id", id);
        if (error) return bad("Could not issue the link.", 500);
        link = `${SITE_BASE}/winter-drop/claim/${t.token}`;
        await evt(id, "invite_link_issued", `link valid ${c.inviteValidDays} days`);
      }
      const u = newToken();
      await db.from("waitlist_entries").update({ unsubscribe_token_hash: u.hash }).eq("id", id);
      const d = inviteDraft({ first_name: e.first_name ?? "there", colour: e.colour, size: e.size, height_cm: e.height_cm }, c, link, `${SITE_BASE}/winter-drop/unsubscribe/${u.token}`);
      const dom = e.email.split("@")[1] ?? "";
      const [{ data: sup }, { data: live }] = await Promise.all([db.from("crm_suppressions").select("value"), db.from("crm_drafts").select("to_address").in("status", ["pending", "approved"]).eq("to_address", e.email)]);
      const ctx: Ctx = { ownDomains: ["yaqeencollective.com"], suppressed: new Set((sup ?? []).map((s: { value: string }) => s.value)), liveThreads: (live ?? []).map((l: { to_address: string }) => ({ org: "Winter Drop waitlist", address: l.to_address })), sentToday: 0, dailyLimit: 25, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set([dom]), killSwitch: false, unsubscribeLine: OPT_OUT };
      const r = await submitDraft(db, { lane: "sales", to: e.email, subject: d.subject, body: d.body, recipientOrg: "Winter Drop waitlist", orgDomain: dom, addressStatus: "verified", claims: [], recipientIsIndividual: true, hasConsentOrB2BBasis: true }, ctx, { framework: `waitlist:${c.key}`, organisationId: null, evidence: { basis: "the person asked to be told about this launch by registering", waitlistEntry: id } });
      await evt(id, "invite_drafted", r.ok ? "draft created for approval, not sent" : `draft refused by the gate: ${r.blockers.join("; ").slice(0, 200)}`);
      await audit(db, userId, "winter_drop.draft_invite", id, { ok: r.ok });
      return NextResponse.json(r.ok ? { ok: true, draftId: r.draftId, holds: r.holds, withLink: Boolean(link) } : { ok: false, blockers: r.blockers });
    }
    return bad("Unknown action.");
  });
}

/** Private launch settings for a campaign (state, prices, dates, allocation, limits, switches). Merged into the stored settings so other campaigns are untouched. */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { campaign?: unknown; settings?: unknown } | null;
    const bb = b as { sizeGuide?: unknown; inventoryPlan?: unknown } | null;
    if (bb?.sizeGuide !== undefined || bb?.inventoryPlan !== undefined) {
      const isGuide = bb.sizeGuide !== undefined; const parsed = isGuide ? parseSizeGuide(bb.sizeGuide) : parsePlan(bb.inventoryPlan);
      if (!parsed.ok) return bad(parsed.error);
      const key = isGuide ? "config.size_guide" : "config.winter_inventory";
      const { error } = await db.from("site_content").upsert({ key, value: parsed.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, isGuide ? "winter.size_guide" : "winter.inventory_plan", "winter-drop", {});
      revalidateTag("settings", "max");
      return NextResponse.json({ ok: true });
    }
    const c = await loadCampaign(b?.campaign ?? "winter-drop"); if (!c || !b || typeof b.settings !== "object" || !b.settings) return bad("Invalid request.");
    const { data: cur } = await db.from("site_content").select("value").eq("key", "config.campaigns").maybeSingle();
    const stored = (cur?.value && typeof cur.value === "object" && !Array.isArray(cur.value) ? cur.value : {}) as Record<string, Record<string, unknown>>;
    const next = { ...stored, [c.key]: { ...(stored[c.key] ?? {}), ...(b.settings as Record<string, unknown>) } };
    const p = parseCampaignSettings(next);
    if (!p.ok) return bad(p.error);
    const { error } = await db.from("site_content").upsert({ key: "config.campaigns", value: p.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "campaign.settings", c.key, { state: p.value[c.key]?.state ?? null, redemptionEnabled: p.value[c.key]?.redemptionEnabled ?? null });
    revalidateTag("settings", "max");
    return NextResponse.json({ ok: true });
  });
}
