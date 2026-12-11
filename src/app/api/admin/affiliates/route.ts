import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { runSync } from "@/lib/acquisition/ledger";
import { summarise, validDiscountCode, type EntryState } from "@/lib/acquisition/affiliate";
import { approvalBlockers, committedPence, giftEconomics, isConditionalWording, type Budget } from "@/lib/acquisition/gifting";
import { costFromRow, costOn, landedPence } from "@/lib/finance/costs";

/**
 * Affiliate terms, commission ledger, creator content rights and gifting economics (Part 2A).
 * It records decisions. It never pays commission, ships a gift, emails a creator or publishes anything: "paid" means the founder paid by hand
 * and recorded it, and every approval carries the approver and time (the database refuses an approved row without them).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
const pence = (v: unknown): number | null => (v === null || v === undefined || v === "" ? null : Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 10_000_000 ? (v as number) : NaN);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim() : undefined);
const today = () => new Date().toISOString().slice(0, 10);


/** Founder-entered costs (product_costs) and counted stock for the handles in a gift. Unknown stays unknown: null is never treated as zero or as available. */
async function giftLines(db: AdminDb, items: { handle: string; quantity: number }[]) {
  const handles = items.map((i) => i.handle);
  const [{ data: costRows }, { data: prods }] = await Promise.all([db.from("product_costs").select("*").in("product_handle", handles).limit(500), db.from("products").select("id,handle").in("handle", handles)]);
  const history = ((costRows ?? []) as Record<string, unknown>[]).map(costFromRow);
  const idByHandle = new Map(((prods ?? []) as { id: string; handle: string }[]).map((p) => [p.handle, p.id]));
  const { data: vars } = idByHandle.size ? await db.from("product_variants").select("product_id,inventory_quantity").in("product_id", [...idByHandle.values()]) : { data: [] };
  const units = new Map<string, number>(); const anyCounted = new Set<string>();
  for (const v of (vars ?? []) as { product_id: string; inventory_quantity: number | null }[]) { if (v.inventory_quantity != null) { anyCounted.add(v.product_id); units.set(v.product_id, (units.get(v.product_id) ?? 0) + Math.max(0, v.inventory_quantity)); } }
  return items.map((i) => {
    const pid = idByHandle.get(i.handle); const cost = costOn(history, i.handle, null, today());
    const row = cost ? history.filter((h) => h.productHandle === i.handle).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] : null;
    return { handle: i.handle, quantity: i.quantity, unitCostPence: row ? landedPence(row) : null, counted: pid && anyCounted.has(pid) ? units.get(pid) ?? 0 : null };
  });
}

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>) { const r = await q; return r.error ? { rows: [] as T[], ready: false } : { rows: r.data ?? [], ready: true }; }

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [entries, terms, rights, gifts, budget, creators] = await Promise.all([
      soft<Record<string, unknown>>(db.from("commission_entries").select("id,creator_id,terms_id,order_id,rate_bps,base_pence,commission_pence,paid_pence,status,flags,approved_at,paid_on,paid_ref,created_at").order("created_at", { ascending: false }).limit(1000)),
      soft<Record<string, unknown>>(db.from("affiliate_terms").select("*").order("created_at", { ascending: false }).limit(500)),
      soft<Record<string, unknown>>(db.from("creator_rights").select("*").order("created_at", { ascending: false }).limit(500)),
      soft<Record<string, unknown>>(db.from("gift_proposals").select("*").order("created_at", { ascending: false }).limit(300)),
      soft<Record<string, unknown>>(db.from("gifting_budget").select("*").limit(1)),
      soft<Record<string, unknown>>(db.from("creators").select("id,name,code").limit(1000)),
    ]);
    const byCreator = new Map<string, EntryState[]>();
    for (const e of entries.rows as unknown as (EntryState & { creator_id: string })[]) byCreator.set(e.creator_id, [...(byCreator.get(e.creator_id) ?? []), e]);
    const summary = Object.fromEntries([...byCreator].map(([k, v]) => [k, summarise(v)]));
    return NextResponse.json({ ready: entries.ready && terms.ready && gifts.ready, entries: entries.rows, terms: terms.rows, rights: rights.rows, gifts: gifts.rows, budget: budget.rows[0] ?? null, creators: creators.rows, summary });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || typeof b.op !== "string") return bad("Invalid request.");
    const by = `admin:${userId}`;
    const now = new Date().toISOString();

    switch (b.op) {
      case "commission.sync": {
        const r = await runSync(db);
        if (!r.ok) return bad(r.note ?? "Could not sync.", 503);
        await audit(db, userId, "affiliate.sync", "commission", { inserted: r.inserted, adjusted: r.adjusted });
        return NextResponse.json({ ...r });
      }
      case "terms.propose": {
        const cid = id(b.creatorId); const pct = Number(b.commissionPct); const win = Number(b.windowDays ?? 30);
        const code = b.discountCode ? String(b.discountCode).toUpperCase() : null;
        if (!cid || !(pct >= 0 && pct <= 50)) return bad("Choose a creator and a commission between 0 and 50%.");
        if (!Number.isInteger(win) || win < 1 || win > 90) return bad("The attribution window is 1 to 90 days.");
        if (code && !validDiscountCode(code)) return bad("A discount code is 3 to 32 letters, numbers, hyphens or underscores.");
        const { data, error } = await db.from("affiliate_terms").insert({ creator_id: cid, commission_bps: Math.round(pct * 100), window_days: win, discount_code: code, discount_note: text(b.discountNote, 200) ?? null, proposed_by: by }).select("id").maybeSingle();
        if (error || !data) return bad("Could not save.", 500);
        await audit(db, userId, "affiliate.terms_proposed", data.id);
        return NextResponse.json({ ok: true, id: data.id });
      }
      case "terms.approve": {
        const tid = id(b.id); if (!tid) return bad("Unknown terms.");
        if (b.acknowledge !== true) return bad("Confirm the rate and window are what you agreed in writing.");
        const { data: t } = await db.from("affiliate_terms").select("id,creator_id,status,commission_bps").eq("id", tid).maybeSingle();
        if (!t || t.status !== "proposed") return bad("Only proposed terms can be approved.", 409);
        await db.from("affiliate_terms").update({ status: "ended" }).eq("creator_id", t.creator_id).eq("status", "approved");
        const { error } = await db.from("affiliate_terms").update({ status: "approved", approved_by: by, approved_at: now }).eq("id", tid);
        if (error) return bad("Could not approve.", 500);
        await db.from("creators").update({ commission_bps: t.commission_bps, updated_at: now }).eq("id", t.creator_id);
        await audit(db, userId, "affiliate.terms_approved", tid);
        return NextResponse.json({ ok: true });
      }
      case "terms.end": {
        const tid = id(b.id); if (!tid) return bad("Unknown terms.");
        await db.from("affiliate_terms").update({ status: "ended" }).eq("id", tid);
        await audit(db, userId, "affiliate.terms_ended", tid);
        return NextResponse.json({ ok: true });
      }
      case "commission.approve": {
        const eid = id(b.id); if (!eid) return bad("Unknown entry.");
        const { data: e } = await db.from("commission_entries").select("id,status,flags").eq("id", eid).maybeSingle();
        if (!e || e.status !== "pending") return bad("Only a pending entry can be approved.", 409);
        if ((e.flags ?? []).length && b.acknowledgeFlags !== true) return bad(`Flagged for review (${(e.flags as string[]).join(", ")}). Check it, then confirm.`, 409);
        const { error } = await db.from("commission_entries").update({ status: "approved", approved_by: by, approved_at: now, updated_at: now }).eq("id", eid);
        if (error) return bad("Could not approve.", 500);
        await audit(db, userId, "affiliate.commission_approved", eid);
        return NextResponse.json({ ok: true });
      }
      case "commission.void": {
        const eid = id(b.id); if (!eid) return bad("Unknown entry.");
        const { data, error } = await db.from("commission_entries").update({ status: "void", updated_at: now }).eq("id", eid).in("status", ["pending", "approved"]).select("id").maybeSingle();
        if (error || !data) return bad("Only an unpaid entry can be voided.", 409);
        await audit(db, userId, "affiliate.commission_voided", eid);
        return NextResponse.json({ ok: true });
      }
      case "commission.mark_paid": {
        // Records a payment the founder made themselves, outside this system. The ledger never moves money.
        const eid = id(b.id); const paidOn = typeof b.paidOn === "string" && DAY.test(b.paidOn) && b.paidOn <= today() ? b.paidOn : null; const ref = text(b.paidRef, 120);
        if (!eid || !paidOn || !ref) return bad("Say when you paid it and give a payment reference.");
        const { data: e } = await db.from("commission_entries").select("id,status,commission_pence").eq("id", eid).maybeSingle();
        if (!e || e.status !== "approved") return bad("Approve it before recording a payment.", 409);
        const { error } = await db.from("commission_entries").update({ status: "paid", paid_pence: e.commission_pence, paid_on: paidOn, paid_ref: ref, updated_at: now }).eq("id", eid);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "affiliate.commission_paid_recorded", eid, { pence: e.commission_pence });
        return NextResponse.json({ ok: true });
      }
      case "rights.add": {
        const cid = id(b.creatorId);
        const perms = { can_repost: b.canRepost === true, can_website: b.canWebsite === true, can_edit: b.canEdit === true, can_ads: b.canAds === true, can_reuse: b.canReuse === true };
        const agreement = text(b.agreementRef, 300); const granted = typeof b.grantedOn === "string" && DAY.test(b.grantedOn) ? b.grantedOn : null;
        const expires = typeof b.expiresOn === "string" && DAY.test(b.expiresOn) ? b.expiresOn : null;
        if (!cid) return bad("Choose a creator.");
        if (Object.values(perms).some(Boolean) && (!agreement || !granted)) return bad("Permission needs a written agreement reference and the date it was given.");
        const { error } = await db.from("creator_rights").insert({ creator_id: cid, asset_id: id(b.assetId), description: text(b.description, 200) ?? null, ...perms, agreement_ref: agreement ?? null, granted_on: granted, expires_on: expires, recorded_by: by });
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "creator.rights_recorded", cid);
        return NextResponse.json({ ok: true });
      }
      case "budget.set": {
        const m = pence(b.monthlyPence); const g = pence(b.perGiftPence); const c = pence(b.perCreatorPence);
        if ([m, g, c].some((x) => Number.isNaN(x))) return bad("Limits are whole pence, zero or more.");
        const { error } = await db.from("gifting_budget").update({ monthly_cap_pence: m, per_gift_cap_pence: g, per_creator_cap_pence: c, updated_at: now }).eq("id", true);
        if (error) return bad("Could not save.", 500);
        await audit(db, userId, "gifting.budget_set", "budget");
        return NextResponse.json({ ok: true });
      }
      case "gift.propose": {
        const cid = id(b.creatorId); const reason = text(b.reason, 500); const opp = text(b.opportunity, 500) ?? null;
        const raw = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]) : [];
        if (!cid || !reason || reason.length < 5) return bad("Choose a creator and say why.");
        if (isConditionalWording(`${reason} ${opp ?? ""}`)) return bad("A gift cannot depend on a post, review or endorsement. Rewrite the reason.");
        if (raw.length < 1 || raw.length > 6 || raw.some((i) => typeof i.handle !== "string" || !/^[a-z0-9-]+$/.test(i.handle) || !Number.isInteger(i.quantity) || (i.quantity as number) < 1 || (i.quantity as number) > 5)) return bad("A gift is one to six items, quantity 1 to 5 each.");
        const packaging = pence(b.packagingPence); const delivery = pence(b.deliveryPence);
        if (Number.isNaN(packaging) || Number.isNaN(delivery)) return bad("Costs are whole pence.");
        const lines = await giftLines(db, raw.map((i) => ({ handle: i.handle as string, quantity: i.quantity as number })));
        const eco = giftEconomics({ lines, packagingPence: packaging, deliveryPence: delivery, reason, opportunity: opp });
        const { data, error } = await db.from("gift_proposals").insert({ creator_id: cid, items: raw.map((i) => ({ handle: i.handle, quantity: i.quantity })), product_cost_pence: eco.productPence, packaging_pence: packaging, delivery_pence: delivery, inventory_checked: eco.inventoryOk, reason, opportunity: opp }).select("id").maybeSingle();
        if (error || !data) return bad("Could not save.", 500);
        await audit(db, userId, "gifting.proposed", data.id);
        return NextResponse.json({ ok: true, id: data.id, totalPence: eco.totalPence, missing: eco.missing, inventoryNote: eco.inventoryNote });
      }
      case "gift.approve":
      case "gift.reject": {
        const gid = id(b.id); if (!gid) return bad("Unknown proposal.");
        const { data: g } = await db.from("gift_proposals").select("*").eq("id", gid).maybeSingle();
        if (!g || g.status !== "proposed") return bad("Only a proposed gift can be decided.", 409);
        if (b.op === "gift.reject") {
          await db.from("gift_proposals").update({ status: "rejected" }).eq("id", gid);
          await audit(db, userId, "gifting.rejected", gid);
          return NextResponse.json({ ok: true });
        }
        if (b.acknowledgeNoStrings !== true) return bad("Confirm this gift carries no condition to post or review.");
        const [{ data: bud }, { data: all }] = await Promise.all([db.from("gifting_budget").select("*").limit(1).maybeSingle(), db.from("gift_proposals").select("creator_id,status,approved_at,actual_cost_pence,product_cost_pence,packaging_pence,delivery_pence").in("status", ["approved", "shipped", "delivered"]).limit(2000)]);
        const rows = ((all ?? []) as Record<string, unknown>[]).map((r) => ({ approved_at: String(r.approved_at ?? ''), creator_id: r.creator_id as string, status: r.status as string, actual_cost_pence: r.actual_cost_pence as number | null, estimate_pence: r.product_cost_pence == null || r.packaging_pence == null || r.delivery_pence == null ? null : (r.product_cost_pence as number) + (r.packaging_pence as number) + (r.delivery_pence as number) }));
        const monthStart = `${today().slice(0, 8)}01`;
        const spentMonth = committedPence(rows.filter((r) => r.approved_at.slice(0, 10) >= monthStart));
        const spentCreator = committedPence(rows.filter((r) => r.creator_id === g.creator_id));
        const items = (g.items as { handle: string; quantity: number }[]);
        const lines = await giftLines(db, items);
        const eco = giftEconomics({ lines, packagingPence: g.packaging_pence, deliveryPence: g.delivery_pence, reason: g.reason, opportunity: g.opportunity });
        const blockers = approvalBlockers(eco, { reason: g.reason }, (bud ?? { monthly_cap_pence: null, per_gift_cap_pence: null, per_creator_cap_pence: null }) as Budget, spentMonth, spentCreator);
        if (blockers.length) return NextResponse.json({ error: blockers[0], blockers }, { status: 422 });
        const { error } = await db.from("gift_proposals").update({ status: "approved", approved_by: by, approved_at: now }).eq("id", gid);
        if (error) return bad("Could not approve.", 500);
        await audit(db, userId, "gifting.approved", gid, { totalPence: eco.totalPence });
        return NextResponse.json({ ok: true });
      }
    }
    return bad("Unknown action.");
  });
}
