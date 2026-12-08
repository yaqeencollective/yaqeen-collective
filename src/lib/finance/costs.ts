import { landedCostPence, type LaunchItem } from "../launch";
import { isDay } from "./expenses";

/**
 * Product cost history. A cost row is effective from a date until the next row replaces it; an order is costed with the row that was
 * effective on the day it was paid, never today's cost. Pure and unit-tested. Integer pence; the purchase currency is converted with the
 * exchange rate the founder recorded (GBP per 1 unit), so history does not move when rates do.
 */
export type CostRow = {
  id?: string; productHandle: string; variantSku?: string | null; effectiveFrom: string;
  supplierUnitMinor: number; purchaseCurrency: string; fxRate: number;
  intlShippingPence: number; dutyPence: number; irrecoverableTaxPence: number; customsPence: number; packagingPence: number; deliveryPence: number;
  wholesalePence?: number | null; note?: string | null;
};
export type UnitCost = { landedPence: number; fulfilmentPence: number; fullPence: number; source: "history" | "launch_quote" };

/** Supplier cost in GBP, plus shipping, duty, irrecoverable tax and customs: what it costs to land one unit. */
export const landedPence = (c: CostRow) => Math.round(c.supplierUnitMinor * c.fxRate) + c.intlShippingPence + c.dutyPence + c.irrecoverableTaxPence + c.customsPence;
/** Packaging and domestic delivery allocated to one unit. */
export const fulfilmentPence = (c: CostRow) => c.packagingPence + c.deliveryPence;

const toUnit = (c: CostRow): UnitCost => ({ landedPence: landedPence(c), fulfilmentPence: fulfilmentPence(c), fullPence: landedPence(c) + fulfilmentPence(c), source: "history" });

/**
 * The cost effective for a product (and variant SKU if one is recorded) on `day`. A SKU-specific row beats a product-level row.
 * With no history, the Ramadan launch quote (`launch_items`) is a labelled fallback; with neither, null (cost unknown, never zero).
 */
export function costOn(history: CostRow[], handle: string, sku: string | null | undefined, day: string, launch?: LaunchItem | null, vatRegistered = false): UnitCost | null {
  const mine = history.filter((c) => c.productHandle === handle && c.effectiveFrom <= day);
  const pick = (rows: CostRow[]) => rows.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  const bySku = sku ? pick(mine.filter((c) => c.variantSku === sku)) : undefined;
  const row = bySku ?? pick(mine.filter((c) => !c.variantSku));
  if (row) return toUnit(row);
  if (launch) { const l = landedCostPence(launch, vatRegistered); if (l !== null) return { landedPence: l, fulfilmentPence: 0, fullPence: l, source: "launch_quote" }; }
  return null;
}

/** Contribution per unit at a retail price: price less cost of goods, fulfilment and the payment fee. */
export function unitEconomics(retailPence: number, cost: UnitCost | null, fee: { bps: number; fixedPence: number }) {
  const feePence = Math.round((retailPence * fee.bps) / 10_000) + fee.fixedPence;
  if (!cost) return { retailPence, feePence, landedPence: null, contributionPence: null, marginPct: null, complete: false as const };
  const contributionPence = retailPence - cost.fullPence - feePence;
  return { retailPence, feePence, landedPence: cost.landedPence, contributionPence, marginPct: retailPence > 0 ? Math.round((contributionPence / retailPence) * 1000) / 10 : null, complete: true as const };
}

const int = (v: unknown, max = 100_000_000) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);
export function parseCost(raw: unknown): { ok: true; value: CostRow } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const handle = typeof b.productHandle === "string" ? b.productHandle.trim().slice(0, 120) : "";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(handle)) return { ok: false, error: "Choose a product." };
  if (!isDay(b.effectiveFrom)) return { ok: false, error: "Enter the date this cost applies from." };
  const unit = int(b.supplierUnitMinor);
  if (unit === null) return { ok: false, error: "Enter the supplier's cost per unit." };
  const cur = typeof b.purchaseCurrency === "string" ? b.purchaseCurrency.trim().toUpperCase() : "GBP";
  if (!/^[A-Z]{3}$/.test(cur)) return { ok: false, error: "Currency must be a three-letter code such as GBP or USD." };
  const fx = typeof b.fxRate === "number" ? b.fxRate : cur === "GBP" ? 1 : NaN;
  if (!(fx > 0 && fx < 1000)) return { ok: false, error: cur === "GBP" ? "Exchange rate must be above zero." : `Enter the exchange rate you used (GBP per 1 ${cur}).` };
  if (cur === "GBP" && fx !== 1) return { ok: false, error: "A pound cost has an exchange rate of 1." };
  const f = (k: string) => (b[k] === undefined || b[k] === null || b[k] === "" ? 0 : int(b[k]));
  const parts = { intlShippingPence: f("intlShippingPence"), dutyPence: f("dutyPence"), irrecoverableTaxPence: f("irrecoverableTaxPence"), customsPence: f("customsPence"), packagingPence: f("packagingPence"), deliveryPence: f("deliveryPence") };
  if (Object.values(parts).some((v) => v === null)) return { ok: false, error: "Costs must be zero or more." };
  const wh = b.wholesalePence === undefined || b.wholesalePence === null || b.wholesalePence === "" ? null : int(b.wholesalePence);
  if (b.wholesalePence !== undefined && b.wholesalePence !== null && b.wholesalePence !== "" && wh === null) return { ok: false, error: "The wholesale price must be zero or more." };
  const sku = typeof b.variantSku === "string" && b.variantSku.trim() ? b.variantSku.trim().slice(0, 60) : null;
  return { ok: true, value: { productHandle: handle, variantSku: sku, effectiveFrom: b.effectiveFrom, supplierUnitMinor: unit, purchaseCurrency: cur, fxRate: fx, ...(parts as Pick<CostRow, "intlShippingPence" | "dutyPence" | "irrecoverableTaxPence" | "customsPence" | "packagingPence" | "deliveryPence">), wholesalePence: wh, note: typeof b.note === "string" ? b.note.trim().slice(0, 300) || null : null } };
}
export const costToRow = (c: CostRow) => ({ product_handle: c.productHandle, variant_sku: c.variantSku ?? null, effective_from: c.effectiveFrom, supplier_unit_minor: c.supplierUnitMinor, purchase_currency: c.purchaseCurrency, fx_rate: c.fxRate, intl_shipping_pence: c.intlShippingPence, duty_pence: c.dutyPence, irrecoverable_tax_pence: c.irrecoverableTaxPence, customs_pence: c.customsPence, packaging_pence: c.packagingPence, delivery_pence: c.deliveryPence, wholesale_pence: c.wholesalePence ?? null, note: c.note ?? null });
export const costFromRow = (r: Record<string, unknown>): CostRow => ({ id: String(r.id), productHandle: String(r.product_handle), variantSku: (r.variant_sku as string | null) ?? null, effectiveFrom: String(r.effective_from), supplierUnitMinor: Number(r.supplier_unit_minor), purchaseCurrency: String(r.purchase_currency), fxRate: Number(r.fx_rate), intlShippingPence: Number(r.intl_shipping_pence), dutyPence: Number(r.duty_pence), irrecoverableTaxPence: Number(r.irrecoverable_tax_pence), customsPence: Number(r.customs_pence), packagingPence: Number(r.packaging_pence), deliveryPence: Number(r.delivery_pence), wholesalePence: (r.wholesale_pence as number | null) ?? null, note: (r.note as string | null) ?? null });
