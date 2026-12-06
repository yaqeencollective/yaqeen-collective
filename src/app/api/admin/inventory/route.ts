import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseInventoryOp, UUID } from "@/lib/admin-commerce";
import { revalidateTag } from "next/cache";

const ERR: Record<string, string> = {
  negative: "That would take stock below zero.", below_reserved: "That is below the units currently held in customers' checkouts. Try again shortly.",
  untracked: "This variant is not tracked yet. Set a count first.", unknown_variant: "Variant not found.", unknown_shipment: "Shipment not found.", not_expected: "That shipment has already been dealt with.", bad_value: "Enter a whole number of units.",
};

/** Stock levels, the adjustment ledger and incoming shipments. All changes go through the database functions, which refuse negative stock and write the ledger. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const u = new URL(req.url);
    const variant = u.searchParams.get("ledger");
    if (variant) {
      if (!UUID.test(variant)) return bad("Invalid variant.");
      const { data } = await db.from("inventory_adjustments").select("id,before_qty,after_qty,delta,reason,note,actor,created_at").eq("variant_id", variant).order("created_at", { ascending: false }).limit(50);
      return NextResponse.json({ ledger: data ?? [] });
    }
    const [v, held, inc] = await Promise.all([
      db.from("product_variants").select("id,title,sku,inventory_quantity,products(handle,title,lifecycle,purchasable,status,low_stock_threshold)").order("product_id").limit(2000),
      db.from("stock_reservations").select("variant_id,quantity").eq("status", "held").gt("expires_at", new Date().toISOString()).limit(5000),
      db.from("incoming_stock").select("id,variant_id,quantity,eta,supplier,reference,status,notes,created_at").in("status", ["expected"]).order("eta", { nullsFirst: false }).limit(500),
    ]);
    const reserved = new Map<string, number>();
    for (const r of (held.data ?? []) as { variant_id: string; quantity: number }[]) reserved.set(r.variant_id, (reserved.get(r.variant_id) ?? 0) + r.quantity);
    type Row = { id: string; title: string; sku: string | null; inventory_quantity: number | null; products: { handle: string; title: string; lifecycle: string; purchasable: boolean; status: string; low_stock_threshold: number } | null };
    const rows = ((v.data ?? []) as Row[]).filter((r) => r.products).map((r) => ({
      id: r.id, product: r.products!.title, handle: r.products!.handle, variant: r.title, sku: r.sku, lifecycle: r.products!.lifecycle, sellable: r.products!.purchasable && r.products!.lifecycle === "live" && r.products!.status === "active",
      onHand: r.inventory_quantity, reserved: reserved.get(r.id) ?? 0, available: r.inventory_quantity === null ? null : Math.max(0, r.inventory_quantity - (reserved.get(r.id) ?? 0)), threshold: r.products!.low_stock_threshold,
    }));
    return NextResponse.json({ variants: rows, incoming: inc.data ?? [] });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseInventoryOp(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const r = p.row as Record<string, unknown>;
    const actor = `admin:${userId}`;
    if (r.op === "adjust") {
      const { data, error } = await db.rpc("adjust_inventory", { p_variant: r.variantId, p_mode: r.mode, p_value: r.value, p_reason: r.reason, p_actor: actor, p_note: r.note ?? null, p_ref: null });
      if (error) return bad("Could not change stock.", 500);
      if (!data?.ok) return bad(ERR[data?.error] ?? "Could not change stock.", 409);
      revalidateTag("products", "max");
      return NextResponse.json({ ok: true, ...data });
    }
    if (r.op === "incoming") {
      const { error } = await db.from("incoming_stock").insert({ variant_id: r.variantId, quantity: r.quantity, eta: r.eta, supplier: r.supplier, reference: r.reference, notes: r.notes });
      if (error) return bad("Could not save the shipment.", 500);
      await audit(db, userId, "incoming.create", String(r.variantId), { quantity: r.quantity });
      return NextResponse.json({ ok: true });
    }
    if (r.op === "receive") {
      const { data, error } = await db.rpc("receive_incoming", { p_id: r.id, p_actor: actor, p_qty: r.quantity ?? null });
      if (error) return bad("Could not receive the shipment.", 500);
      if (!data?.ok) return bad(ERR[data?.error] ?? "Could not receive the shipment.", 409);
      revalidateTag("products", "max");
      return NextResponse.json({ ok: true, ...data });
    }
    const { error } = await db.from("incoming_stock").update({ status: "cancelled" }).eq("id", r.id).eq("status", "expected");
    if (error) return bad("Could not cancel.", 500);
    await audit(db, userId, "incoming.cancel", String(r.id));
    return NextResponse.json({ ok: true });
  });
}
