import { NextResponse } from "next/server";
import { withAdmin, audit } from "@/lib/admin-route";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";
import { isTestEmail } from "@/lib/test-contact";
import { SEGMENTS, addPerson, productSegments, tally, type Person, type SegmentKey } from "@/lib/segments";

/** Segment counts over the single customer database. Counts only; no addresses leave this route. Admin only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const [{ data: wl }, { data: subs }, { data: orders }, { data: ws }, { data: prods }] = await Promise.all([
      db.from("waitlist_entries").select("email,campaign,product_handle,kind,consent,status").is("erased_at", null).limit(20000),
      db.from("subscribers").select("email,status").limit(50000),
      db.from("orders").select("id,email").or(LIVE_ORDERS_FILTER).in("payment_status", ["paid", "partially_refunded"]).limit(20000),
      db.from("wholesale_enquiries").select("email").limit(5000),
      db.from("products").select("id,handle,type,tags,gift_category").limit(2000),
    ]);
    const { data: oi } = await db.from("order_items").select("order_id,variant_id").limit(50000);
    const { data: vars } = await db.from("product_variants").select("id,product_id").limit(5000);
    const handleOfVariant = new Map<string, string>(); const prodById = new Map<string, Record<string, unknown>>(((prods ?? []) as Record<string, unknown>[]).map((p) => [String(p.id), p]));
    for (const v of (vars ?? []) as { id: string; product_id: string }[]) handleOfVariant.set(v.id, v.product_id);
    const subscribed = new Set(((subs ?? []) as { email: string; status: string }[]).filter((s) => s.status === "subscribed").map((s) => s.email.toLowerCase()));
    const people = new Map<string, Person>();
    for (const e of (wl ?? []) as { email: string; campaign: string | null; product_handle: string | null; kind: string; consent: boolean; status: string }[]) {
      if (e.status === "removed" || e.status === "unsubscribed" || isTestEmail(e.email)) continue;
      const segs: SegmentKey[] = [];
      if (e.campaign === "winter-drop" || (e.product_handle ?? "").includes("djellaba")) segs.push("djellaba");
      if (e.kind === "gift_box" || e.campaign === "gift-box") segs.push("gift_box");
      addPerson(people, e.email, segs, e.consent || subscribed.has(e.email.toLowerCase()));
    }
    const perOrder = new Map<string, Set<SegmentKey>>();
    for (const i of (oi ?? []) as { order_id: string; variant_id: string }[]) { const p = prodById.get(handleOfVariant.get(i.variant_id) ?? ""); if (p) { const set = perOrder.get(i.order_id) ?? new Set<SegmentKey>(); for (const s of productSegments(p as never)) set.add(s); perOrder.set(i.order_id, set); } }
    const orderCount = new Map<string, number>();
    for (const o of (orders ?? []) as { id: string; email: string | null }[]) { if (!o.email) continue; const e = o.email.toLowerCase(); orderCount.set(e, (orderCount.get(e) ?? 0) + 1); addPerson(people, e, ["previous", ...(perOrder.get(o.id) ?? [])], subscribed.has(e)); }
    for (const [e, n] of orderCount) if (n > 1) addPerson(people, e, ["repeat"], subscribed.has(e));
    for (const w of (ws ?? []) as { email: string | null }[]) if (w.email) addPerson(people, w.email, ["wholesale"], subscribed.has(w.email.toLowerCase()));
    const t = tally([...people.values()]);
    await audit(db, userId, "audience.view", "segments");
    return NextResponse.json({ total: people.size, marketable: [...people.values()].filter((p) => p.marketing).length, subscribers: subscribed.size, segments: SEGMENTS.map(([key, label]) => ({ key, label, ...t[key] })),
      notes: ["Giveaway participants appear only after a giveaway exists and an entrant separately consented.", "Ramadan and Eid gifting segments fill from tagged products and campaigns; none exists yet.", "Sending to any segment is a separate approval; automatic sending is off."] });
  });
}
