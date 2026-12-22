import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseOrderAction, UUID } from "@/lib/admin-commerce";
import { makeMailer } from "@/lib/mailer";
import { sendOrderEmail } from "@/lib/order-mail";

const LIST = "id,order_number,created_at,customer_name,email,total_pence,refunded_pence,payment_status,fulfilment_status,needs_review,review_reason,shipping_country,stripe_session_id";
const PAY = ["pending", "paid", "failed", "partially_refunded", "refunded"];
const FUL = ["unfulfilled", "packed", "shipped", "delivered", "cancelled"];

/** Orders. The list carries no street address; the detail view (one order at a time) does, and is audited. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const u = new URL(req.url);
    const id = u.searchParams.get("id");
    if (id) {
      if (!UUID.test(id)) return bad("Invalid order.");
      const { data: order } = await db.from("orders").select("*").eq("id", id).maybeSingle();
      if (!order) return bad("Order not found.", 404);
      const [items, bundles] = await Promise.all([db.from("order_items").select("title,variant_title,sku,quantity,unit_pence,bundle_id").eq("order_id", id), db.from("order_bundles").select("*").eq("order_id", id)]);
      await audit(db, userId, "order.view", String(order.order_number));
      return NextResponse.json({ order, items: items.data ?? [], bundles: bundles.data ?? [] });
    }
    let q = db.from("orders").select(LIST, { count: "exact" }).order("created_at", { ascending: false }).limit(100);
    const pay = u.searchParams.get("payment"); if (pay && PAY.includes(pay)) q = q.eq("payment_status", pay);
    const ful = u.searchParams.get("fulfilment"); if (ful && FUL.includes(ful)) q = q.eq("fulfilment_status", ful);
    if (u.searchParams.get("review") === "1") q = q.eq("needs_review", true);
    const n = Number(u.searchParams.get("number")); if (Number.isInteger(n) && n > 0) q = q.eq("order_number", n);
    const { data, count, error } = await q;
    if (error) return bad("Could not load orders.", 500);
    return NextResponse.json({ orders: data ?? [], total: count ?? 0 });
  });
}

export async function PATCH(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseOrderAction(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const a = p.row;
    if (a.action === "fulfil") {
      const { data, error } = await db.rpc("set_fulfilment", { p_order: a.id, p_status: a.status, p_carrier: a.carrier ?? null, p_number: a.number ?? null, p_url: a.url ?? null, p_actor: `admin:${userId}` });
      if (error) return bad("Could not update the order.", 500);
      if (!data?.ok) return bad(({ bad_transition: "That change is not allowed from the current status.", unpaid: "This order has not been paid.", unknown_order: "Order not found." } as Record<string, string>)[data?.error] ?? "Could not update the order.", 409);
      let emailed = false;
      if (a.status === "shipped" && a.notify) { try { emailed = await sendOrderEmail(db, makeMailer(db), a.id, "shipping"); } catch { /* the order is already updated; the owner can resend */ } }
      return NextResponse.json({ ok: true, emailed });
    }
    if (a.action === "note") {
      const { error } = await db.from("orders").update({ internal_notes: a.note || null }).eq("id", a.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "order.note", a.id);
      return NextResponse.json({ ok: true });
    }
    if (a.action === "shipping_cost") {
      const { error } = await db.from("orders").update({ shipping_cost_actual_pence: a.actualPence ?? null, shipping_cost_note: a.note || null }).eq("id", a.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "order.shipping_cost", a.id, { actualPence: a.actualPence ?? null });
      return NextResponse.json({ ok: true });
    }
    if (a.action === "clear_review") {
      const { error } = await db.from("orders").update({ needs_review: false }).eq("id", a.id);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "order.review_cleared", a.id);
      return NextResponse.json({ ok: true });
    }
    // resend_confirmation: an explicit action, so it is allowed to send again (a fresh key), and it is audited.
    let sent = false;
    try { sent = await sendOrderEmail(db, makeMailer(db), a.id, "confirmation", `order_confirmation:${a.id}:resend:${Date.now()}`); } catch { /* reported below */ }
    await audit(db, userId, "order.resend_confirmation", a.id, { sent });
    return NextResponse.json({ ok: true, sent });
  });
}
