import { NextResponse } from "next/server";
import { bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { loadFinance } from "@/lib/finance/data";
import { evaluateOffer, maxSafeDiscountPence, type BasketLine, type Offer } from "@/lib/promotions";

/**
 * Tests a proposed offer against the REAL recorded product costs (Admin, Finance, Product costs). Read-only: it issues nothing.
 * Retail prices come from the catalogue, never from the request. Body: { offer: {kind:"percent",percent}|{kind:"amount",pence}, basket: [{handle, sku?, quantity}] }.
 */
export async function POST(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const b = (await req.json().catch(() => null)) as { offer?: Offer; basket?: { handle?: string; sku?: string | null; quantity?: number }[] } | null;
    const o = b?.offer;
    if (!o || (o.kind !== "percent" && o.kind !== "amount")) return bad("Choose a percentage or a fixed amount.");
    if (!Array.isArray(b?.basket) || !b.basket.length || b.basket.length > 20) return bad("Add one to twenty products.");
    const fin = await loadFinance(db, new Date(Date.now() - 90 * 86_400_000).toISOString());
    const lines: BasketLine[] = [];
    for (const l of b.basket) {
      const qty = Number.isInteger(l.quantity) && (l.quantity as number) > 0 && (l.quantity as number) <= 20 ? (l.quantity as number) : 1;
      const v = fin.variants.find((x) => x.handle === l.handle && (!l.sku || x.sku === l.sku));
      if (!v) return bad(`Unknown product: ${String(l.handle).slice(0, 60)}`);
      lines.push({ handle: v.handle, sku: v.sku, retailPence: v.pricePence, quantity: qty });
    }
    const day = new Date().toISOString().slice(0, 10);
    const verdict = evaluateOffer(o, lines, fin.costs, day);
    const maxSafe = maxSafeDiscountPence(lines, fin.costs, day);
    return NextResponse.json({ verdict, maxSafeDiscountPence: maxSafe, missingTables: fin.missingTables });
  });
}
