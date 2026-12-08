import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { costFromRow, costToRow, landedPence, parseCost } from "@/lib/finance/costs";

/**
 * Product cost history. Adding a cost never edits an earlier row: a change of supplier price is a NEW row effective from a date, so orders
 * paid before it keep the cost that applied then. There is no delete (a wrong row is superseded by a later one on the same day's key being rejected).
 */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const handle = new URL(req.url).searchParams.get("product");
    let q = db.from("product_costs").select("*").order("effective_from", { ascending: false }).limit(2000);
    if (handle) q = q.eq("product_handle", handle);
    const { data, error } = await q;
    if (error) return NextResponse.json({ error: "The product costs table is not available yet (migration 017).", costs: [] }, { status: 503 });
    return NextResponse.json({ costs: (data ?? []).map((r: Record<string, unknown>) => ({ ...costFromRow(r), landedPence: landedPence(costFromRow(r)) })) });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const p = parseCost(await req.json().catch(() => null));
    if (!p.ok) return bad(p.error);
    const prod = await db.from("products").select("handle").eq("handle", p.value.productHandle).maybeSingle();
    if (!prod.data) return bad("Unknown product.", 404);
    const { data, error } = await db.from("product_costs").insert(costToRow(p.value)).select("id").single();
    if (error) return bad(error.code === "23505" ? "A cost for this product, variant and date already exists. Use a later date for a change." : "Could not save the cost.", error.code === "23505" ? 409 : 500);
    await audit(db, userId, "cost.create", `product_cost:${data.id}`, { product: p.value.productHandle, sku: p.value.variantSku ?? null, effectiveFrom: p.value.effectiveFrom, landedPence: landedPence(p.value) });
    return NextResponse.json({ ok: true, id: data.id });
  });
}
