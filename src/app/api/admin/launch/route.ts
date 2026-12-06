import { NextResponse } from "next/server";
import { audit, bad, withAdmin } from "@/lib/admin-route";
import { parseLaunchItem, parseLaunchSettings } from "@/lib/admin-validate";
import { getProducts } from "@/lib/commerce";
import { loadGiftConfig } from "@/lib/gifts/load";
import { mergeVat } from "@/lib/vat-monitor";

const camelItem = (r: Record<string, unknown>) => ({
  productHandle: r.product_handle, supplierName: r.supplier_name, supplierContact: r.supplier_contact, supplierUrl: r.supplier_url, quoteNotes: r.quote_notes, quoteDate: r.quote_date,
  unitCostPence: r.unit_cost_pence, shippingPerUnitPence: r.shipping_per_unit_pence, dutyPerUnitPence: r.duty_per_unit_pence, otherPerUnitPence: r.other_per_unit_pence, supplierVatPerUnitPence: r.supplier_vat_per_unit_pence ?? 0, importVatPerUnitPence: r.import_vat_per_unit_pence ?? 0,
  proposedRetailPence: r.proposed_retail_pence, moq: r.moq, plannedOrderQty: r.planned_order_qty, incomingQty: r.incoming_qty, incomingEta: r.incoming_eta, stage: r.stage, notes: r.notes,
});
const camelSettings = (r: Record<string, unknown> | null) => r ? { budgetPence: r.budget_pence, paymentFeeBps: r.payment_fee_bps, paymentFeeFixedPence: r.payment_fee_fixed_pence, packagingPerOrderPence: r.packaging_per_order_pence, postagePerOrderPence: r.postage_per_order_pence, waitlistConversionPct: r.waitlist_conversion_pct } : null;
const camelEntry = (r: Record<string, unknown>) => ({ id: r.id, kind: r.kind, email: r.email, productHandle: r.product_handle, productTitle: r.product_title, colour: r.colour, size: r.size, gift: r.gift, consent: r.consent, source: r.source, status: r.status, createdAt: r.created_at });

/** Everything the Ramadan Launch dashboard needs, in one authenticated read. Admin only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const [entries, items, settings, products, gifts, vat] = await Promise.all([
      db.from("waitlist_entries").select("*").order("created_at", { ascending: false }).limit(5000),
      db.from("launch_items").select("*"),
      db.from("launch_settings").select("*").maybeSingle(),
      getProducts(),
      loadGiftConfig(),
      db.from("site_content").select("value").eq("key", "config.vat").maybeSingle(),
    ]);
    if (entries.error || items.error || settings.error) return bad("Could not load launch data.", 500);
    return NextResponse.json({
      entries: (entries.data as Record<string, unknown>[]).map(camelEntry),
      items: (items.data as Record<string, unknown>[]).map(camelItem),
      settings: camelSettings(settings.data),
      vatRegistered: mergeVat(vat.data?.value).registered,
      products: products.map((p) => ({ handle: p.handle, title: p.title, type: p.type, lifecycle: p.lifecycle ?? "live", purchasable: p.purchasable !== false, preorderEnabled: p.preorderEnabled === true, lowStockThreshold: p.lowStockThreshold ?? 3, tracked: p.variants.some((v) => typeof v.inventory === "number"), stock: p.variants.reduce((n, v) => n + (typeof v.inventory === "number" ? v.inventory : 0), 0), variants: p.variants.length, preview: p.preview === true, provisional: Boolean(p.provisionalPrice) })),
      gifts,
    });
  });
}

export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const body = (await req.json().catch(() => null)) as { kind?: string; value?: unknown } | null;
    if (body?.kind === "settings") {
      const p = parseLaunchSettings(body.value);
      if (!p.ok) return bad(p.error);
      const { error } = await db.from("launch_settings").upsert(p.row);
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "launch.settings", "launch_settings", p.row);
      return NextResponse.json({ ok: true });
    }
    if (body?.kind === "item") {
      const p = parseLaunchItem(body.value);
      if (!p.ok) return bad(p.error);
      const { error } = await db.from("launch_items").upsert(p.row, { onConflict: "product_handle" });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, "launch.item", String(p.row.product_handle), { stage: p.row.stage, qty: p.row.planned_order_qty });
      return NextResponse.json({ ok: true });
    }
    return bad("Unknown request.");
  });
}
