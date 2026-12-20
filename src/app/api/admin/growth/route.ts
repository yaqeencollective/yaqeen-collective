import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { parseGrowthOp } from "@/lib/growth";
import { creatorPerformance, type RefOrder } from "@/lib/referral";
import { LIVE_ORDERS_FILTER } from "@/lib/orders-filter";

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ rows: T[]; ready: boolean }> {
  const r = await q;
  return r.error ? { rows: [], ready: false } : { rows: r.data ?? [], ready: true };
}

/** Creators and the content plan for the founder. Records only: it never contacts a creator, posts, or pays commission. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const [creators, plan] = await Promise.all([
      soft<{ id: string; code: string; commission_bps: number | null; status: string }>(db.from("creators").select("id,code,name,platform,handle,status,commission_bps,gifted_item,notes,created_at").order("created_at", { ascending: false }).limit(500)),
      soft<{ id: string; due_on: string; channel: string; title: string; notes: string | null; status: string }>(db.from("content_plan").select("id,due_on,channel,title,notes,status").order("due_on").limit(500)),
    ]);
    // Revenue credited to each creator: touches written by the payment webhook, joined to the paid orders they point at.
    const touches = await soft<{ creator_code: string; order_id: string }>(db.from("attribution_touches").select("creator_code,order_id").not("creator_code", "is", null).not("order_id", "is", null).limit(5000));
    const ids = touches.rows.map((t) => t.order_id);
    const orders = ids.length ? await soft<{ id: string; total_pence: number; refunded_pence: number }>(db.from("orders").select("id,total_pence,refunded_pence").or(LIVE_ORDERS_FILTER).in("id", ids.slice(0, 1000))) : { rows: [] as { id: string; total_pence: number; refunded_pence: number }[] };
    const byId = new Map(orders.rows.map((o) => [o.id, o]));
    const credited: RefOrder[] = touches.rows.flatMap((t) => { const o = byId.get(t.order_id); return o ? [{ creator_code: t.creator_code, total_pence: o.total_pence, refunded_pence: o.refunded_pence }] : []; });
    const performance = creatorPerformance(creators.rows.map((c) => ({ code: c.code, commission_bps: c.commission_bps, status: c.status })), credited);
    return NextResponse.json({ ready: creators.ready && plan.ready, creators: creators.rows, plan: plan.rows, performance });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const p = parseGrowthOp(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const o = p.value;
    if (o.op === "creator.add") {
      const { error } = await db.from("creators").insert({ code: o.code, name: o.name, platform: o.platform, handle: o.handle, commission_bps: o.commissionBps, notes: o.notes });
      if (error) return bad((error as { code?: string }).code === "23505" ? "That code is already used." : "Could not save.", (error as { code?: string }).code === "23505" ? 409 : 500);
      await audit(db, userId, "creator.add", o.code);
    } else if (o.op === "creator.status") {
      const { data, error } = await db.from("creators").update({ status: o.status, updated_at: new Date().toISOString() }).eq("id", o.id).select("id").maybeSingle();
      if (error || !data) return bad("Unknown creator.", 404);
      await audit(db, userId, "creator.status", o.id, { status: o.status });
    } else if (o.op === "plan.add") {
      const { error } = await db.from("content_plan").insert({ due_on: o.dueOn, channel: o.channel, title: o.title, notes: o.notes });
      if (error) return bad((error as { code?: string }).code === "23505" ? "That task is already planned for that day." : "Could not save.", (error as { code?: string }).code === "23505" ? 409 : 500);
      await audit(db, userId, "plan.add", o.title);
    } else {
      const { data, error } = await db.from("content_plan").update({ status: o.status }).eq("id", o.id).select("id").maybeSingle();
      if (error || !data) return bad("Unknown task.", 404);
      await audit(db, userId, "plan.status", o.id, { status: o.status });
    }
    return NextResponse.json({ ok: true });
  });
}
