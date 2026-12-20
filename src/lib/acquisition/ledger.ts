import { commissionOf, eligibility, goodsPence, reconcile, type EntryState, type OrderFacts, type Terms } from "./affiliate";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

/**
 * Commission ledger sync. `planSync` is pure: it takes what the database holds and returns the rows to insert and the rows to adjust.
 * `runSync` applies the plan. Nothing here approves or pays anything: new entries are always `pending` and flagged ones need the founder.
 */
export type Touch = { creator_code: string; order_id: string };
export type CreatorRow = { id: string; code: string; name: string; business_contact: string | null; contact_channel: string | null };
export type OrderRow = OrderFacts & { paid_at: string | null };
export type EntryRow = EntryState & { id: string; order_id: string; creator_id: string; flags: string[]; approved_by: string | null };

export type Plan = {
  inserts: { creator_id: string; terms_id: string; order_id: string; rate_bps: number; base_pence: number; commission_pence: number; flags: string[] }[];
  adjustments: { id: string; base_pence: number; commission_pence: number; status: EntryState["status"]; owed_back_pence: number }[];
  skipped: { order_id: string; creator_code: string; reasons: string[] }[];
};

export function planSync(input: { touches: Touch[]; creators: CreatorRow[]; terms: (Terms & { creator_id: string })[]; orders: OrderRow[]; entries: EntryRow[] }): Plan {
  const plan: Plan = { inserts: [], adjustments: [], skipped: [] };
  const byCode = new Map(input.creators.map((c) => [c.code, c]));
  const liveTerms = new Map(input.terms.filter((t) => t.status === "approved").map((t) => [t.creator_id, t]));
  const orders = new Map(input.orders.map((o) => [o.id, o]));
  const entryByOrder = new Map(input.entries.map((e) => [e.order_id, e]));
  const seen = new Set<string>();

  for (const t of input.touches) {
    if (seen.has(t.order_id)) continue; // one commission per order, whichever touch came first
    seen.add(t.order_id);
    const o = orders.get(t.order_id); const c = byCode.get(t.creator_code);
    if (!o || !c) continue;
    const existing = entryByOrder.get(o.id);
    if (existing) {
      const r = reconcile(existing, o);
      if (r.base_pence !== existing.base_pence || r.commission_pence !== existing.commission_pence || r.status !== existing.status || r.owed_back_pence > 0) {
        plan.adjustments.push({ id: existing.id, ...r });
      }
      continue;
    }
    const terms = liveTerms.get(c.id) ?? null;
    const emails = c.contact_channel === "email" && c.business_contact ? [c.business_contact] : [];
    // The checkout does not record when the link was first followed (only the order), so the attribution window is enforced by the
    // referral cookie lifetime (REF_DAYS) rather than here. Say so in the docs; do not pretend this check ran.
    const e = eligibility(o, { id: c.id, code: c.code, emails, name: c.name }, terms, null);
    if (!e.eligible || !terms) { plan.skipped.push({ order_id: o.id, creator_code: c.code, reasons: e.reasons }); continue; }
    const base = goodsPence(o);
    plan.inserts.push({ creator_id: c.id, terms_id: terms.id, order_id: o.id, rate_bps: terms.commission_bps, base_pence: base, commission_pence: commissionOf(base, terms.commission_bps), flags: e.flags });
  }
  return plan;
}

type Db = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Reads, plans and applies. Returns counts so the founder sees what changed. A missing table (migration 022 not applied) is reported, not thrown. */
export async function runSync(db: Db): Promise<{ ok: boolean; inserted: number; adjusted: number; skipped: Plan["skipped"]; owedBackPence: number; note?: string }> {
  const touches = await db.from("attribution_touches").select("creator_code,order_id").not("creator_code", "is", null).not("order_id", "is", null).limit(5000);
  const entriesQ = await db.from("commission_entries").select("id,order_id,creator_id,base_pence,commission_pence,paid_pence,status,rate_bps,flags,approved_by").limit(5000);
  if (touches.error || entriesQ.error) return { ok: false, inserted: 0, adjusted: 0, skipped: [], owedBackPence: 0, note: "The affiliate tables are not set up in this database yet." };
  const touchRows = (touches.data ?? []) as Touch[];
  const orderIds = [...new Set(touchRows.map((t) => t.order_id))].slice(0, 1000);
  const [creators, terms, orders] = await Promise.all([
    db.from("creators").select("id,code,name,business_contact,contact_channel").limit(2000),
    db.from("affiliate_terms").select("id,creator_id,commission_bps,window_days,discount_code,status").limit(2000),
    orderIds.length ? db.from("orders").select("id,email,customer_name,total_pence,shipping_pence,discount_pence,refunded_pence,payment_status,fulfilment_status,paid_at").or(LIVE_ORDERS_FILTER).in("id", orderIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (creators.error || terms.error || orders.error) return { ok: false, inserted: 0, adjusted: 0, skipped: [], owedBackPence: 0, note: "Could not read the orders." };
  const plan = planSync({ touches: touchRows, creators: creators.data ?? [], terms: terms.data ?? [], orders: orders.data ?? [], entries: entriesQ.data ?? [] });
  let inserted = 0; let adjusted = 0;
  for (const row of plan.inserts) {
    const { error } = await db.from("commission_entries").insert({ ...row, status: "pending" });
    if (!error) inserted++; // a unique violation means another sync already created it: fine
  }
  for (const a of plan.adjustments) {
    const { error } = await db.from("commission_entries").update({ base_pence: a.base_pence, commission_pence: a.commission_pence, status: a.status, updated_at: new Date().toISOString() }).eq("id", a.id);
    if (!error) adjusted++;
  }
  return { ok: true, inserted, adjusted, skipped: plan.skipped, owedBackPence: plan.adjustments.reduce((s, a) => s + a.owed_back_pence, 0) };
}
