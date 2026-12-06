/**
 * Ramadan Launch planning maths. Pure and unit-tested. All money is integer pence.
 * The point is a purchasing decision on a small budget: what does each piece really cost landed, what is left of the
 * margin after payment fees, packaging and postage, how much is committed versus planned against the budget, and how much
 * demand does the waiting list honestly support. Assumptions (fee rates, conversion) live in `launch_settings` and are shown as such.
 */

export type LaunchStage = "researching" | "quoted" | "sample_ordered" | "approved" | "ordered" | "in_transit" | "received" | "dropped";

export type LaunchItem = {
  productHandle: string;
  supplierName?: string | null; supplierContact?: string | null; supplierUrl?: string | null;
  quoteNotes?: string | null; quoteDate?: string | null;
  unitCostPence?: number | null; shippingPerUnitPence: number; dutyPerUnitPence: number; otherPerUnitPence: number;
  /** VAT on the supplier's invoice and VAT paid at import, per unit. A real cost while the business is NOT VAT-registered (it cannot be reclaimed). */
  supplierVatPerUnitPence?: number; importVatPerUnitPence?: number;
  proposedRetailPence?: number | null; moq?: number | null; plannedOrderQty: number;
  incomingQty: number; incomingEta?: string | null; stage: LaunchStage; notes?: string | null;
};

export type LaunchSettings = {
  budgetPence: number; paymentFeeBps: number; paymentFeeFixedPence: number;
  packagingPerOrderPence: number; postagePerOrderPence: number; waitlistConversionPct: number;
  /** From config.vat.registered (not stored in launch_settings). Unset or false = unregistered: supplier and import VAT are costs. */
  vatRegistered?: boolean;
};

export const DEFAULT_SETTINGS: LaunchSettings = { budgetPence: 30000, paymentFeeBps: 150, paymentFeeFixedPence: 20, packagingPerOrderPence: 0, postagePerOrderPence: 0, waitlistConversionPct: 10 };

/** Stock is paid for from here on. */
export const COMMITTED: LaunchStage[] = ["ordered", "in_transit", "received"];
/** Not yet paid for but intended. `researching` and `dropped` never count. */
export const PLANNED: LaunchStage[] = ["quoted", "sample_ordered", "approved"];

type CostFields = Pick<LaunchItem, "unitCostPence" | "shippingPerUnitPence" | "dutyPerUnitPence" | "otherPerUnitPence" | "supplierVatPerUnitPence" | "importVatPerUnitPence">;

/**
 * VAT that is a real cost per unit. While the business is NOT VAT-registered, VAT on supplier invoices and import VAT cannot be reclaimed, so
 * it is part of what the stock actually costs. Once registered, recoverable input VAT is not a cost and is left out.
 */
export const irrecoverableVatPence = (i: Pick<LaunchItem, "supplierVatPerUnitPence" | "importVatPerUnitPence">, vatRegistered = false): number =>
  vatRegistered ? 0 : (i.supplierVatPerUnitPence ?? 0) + (i.importVatPerUnitPence ?? 0);

/** Cost to land one unit in the warehouse, including irrecoverable VAT. Null while there is no supplier quote. */
export function landedCostPence(i: CostFields, vatRegistered = false): number | null {
  if (i.unitCostPence == null) return null;
  return i.unitCostPence + i.shippingPerUnitPence + i.dutyPerUnitPence + i.otherPerUnitPence + irrecoverableVatPence(i, vatRegistered);
}

export type Margin = {
  landedPence: number; retailPence: number;
  /** The part of `landedPence` that is VAT which cannot be reclaimed (zero once registered). */
  irrecoverableVatPence: number;
  grossPence: number; grossPct: number;
  feePence: number; contributionPence: number; contributionPct: number;
  /** Units to sell to recover what a planned order costs (contribution per unit). Null when each sale loses money. */
  breakEvenUnits: number | null;
};

/** Gross margin = retail minus landed cost. Contribution also removes the payment fee, packaging and postage per order (one unit per order, conservative). */
export function marginOf(i: LaunchItem, s: LaunchSettings): Margin | null {
  const landed = landedCostPence(i, s.vatRegistered === true);
  if (landed == null || !i.proposedRetailPence) return null;
  const retail = i.proposedRetailPence;
  const gross = retail - landed;
  const fee = Math.round((retail * s.paymentFeeBps) / 10000) + s.paymentFeeFixedPence;
  const contribution = gross - fee - s.packagingPerOrderPence - s.postagePerOrderPence;
  const outlay = landed * i.plannedOrderQty;
  return {
    landedPence: landed, retailPence: retail, irrecoverableVatPence: irrecoverableVatPence(i, s.vatRegistered === true), grossPence: gross, grossPct: round1((gross / retail) * 100),
    feePence: fee, contributionPence: contribution, contributionPct: round1((contribution / retail) * 100),
    breakEvenUnits: contribution > 0 && outlay > 0 ? Math.ceil(outlay / contribution) : null,
  };
}
const round1 = (n: number) => Math.round(n * 10) / 10;

export type Budget = {
  budgetPence: number; committedPence: number; plannedPence: number; totalPence: number; remainingPence: number; over: boolean;
  /** Items that count but have no quote, so the total is a floor, not a forecast. */
  unquoted: string[];
};

export function budgetOf(items: LaunchItem[], s: LaunchSettings): Budget {
  let committed = 0; let planned = 0; const unquoted: string[] = [];
  for (const i of items) {
    if (i.stage === "dropped") continue;
    const kind = COMMITTED.includes(i.stage) ? "c" : PLANNED.includes(i.stage) || (i.stage === "researching" && i.plannedOrderQty > 0) ? "p" : null;
    if (!kind) continue;
    const landed = landedCostPence(i, s.vatRegistered === true);
    if (landed == null) { if (i.plannedOrderQty > 0) unquoted.push(i.productHandle); continue; }
    const cost = landed * i.plannedOrderQty;
    if (kind === "c") committed += cost; else planned += cost;
  }
  const total = committed + planned;
  return { budgetPence: s.budgetPence, committedPence: committed, plannedPence: planned, totalPence: total, remainingPence: s.budgetPence - total, over: total > s.budgetPence, unquoted };
}

/** Warnings the owner should see before paying a supplier. */
export function planWarnings(i: LaunchItem, s: LaunchSettings): string[] {
  const w: string[] = [];
  if (i.moq && i.plannedOrderQty > 0 && i.plannedOrderQty < i.moq) w.push(`Planned quantity ${i.plannedOrderQty} is below the supplier minimum of ${i.moq}.`);
  const m = marginOf(i, s);
  if (m && m.contributionPence <= 0) w.push("Each sale loses money after fees, packaging and postage.");
  else if (m && m.contributionPct < 20) w.push(`Contribution margin is thin (${m.contributionPct}%).`);
  if (i.unitCostPence != null && !i.proposedRetailPence) w.push("No proposed retail price yet.");
  return w;
}

// ─── Demand ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type WaitEntry = {
  kind: "product" | "gift_box"; email: string; productHandle?: string | null; colour?: string | null; size?: string | null;
  gift?: { boxId: string; items: { title: string; variantTitle?: string; quantity: number }[] } | null;
  consent?: boolean; status?: string; createdAt?: string;
};

const tally = (xs: (string | null | undefined)[]) => {
  const m = new Map<string, number>();
  for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export type ProductDemand = {
  productHandle: string; registrations: number; people: number; withConsent: number;
  colours: { label: string; count: number }[]; sizes: { label: string; count: number }[];
  /** colour x size counts, for sizing an order by variant */
  matrix: { colour: string; size: string; count: number }[];
  /** Honest estimate: registrations x the owner's assumed conversion rate, rounded up. An assumption, not a forecast. */
  estimatedUnits: number;
};

export function demandByProduct(entries: WaitEntry[], s: LaunchSettings): ProductDemand[] {
  const active = entries.filter((e) => e.status !== "removed" && e.status !== "unsubscribed");
  const byProduct = new Map<string, WaitEntry[]>();
  for (const e of active) if (e.kind === "product" && e.productHandle) byProduct.set(e.productHandle, [...(byProduct.get(e.productHandle) ?? []), e]);
  return [...byProduct].map(([productHandle, list]) => {
    const people = new Set(list.map((e) => e.email.toLowerCase()));
    const cells = new Map<string, number>();
    for (const e of list) { const k = `${e.colour ?? "Any"}|${e.size ?? "Any"}`; cells.set(k, (cells.get(k) ?? 0) + 1); }
    return {
      productHandle, registrations: list.length, people: people.size, withConsent: list.filter((e) => e.consent).length,
      colours: tally(list.map((e) => e.colour ?? "Any")), sizes: tally(list.map((e) => e.size ?? "Any")),
      matrix: [...cells].map(([k, count]) => { const [colour, size] = k.split("|"); return { colour, size, count }; }).sort((a, b) => b.count - a.count),
      estimatedUnits: Math.ceil((people.size * s.waitlistConversionPct) / 100),
    };
  }).sort((a, b) => b.registrations - a.registrations);
}

/** Which gift boxes people ask for, grouped by what is in them (same pieces in any order = one combination). */
export function popularGiftCombos(entries: WaitEntry[]) {
  const m = new Map<string, { boxId: string; pieces: string[]; count: number }>();
  for (const e of entries) {
    if (e.kind !== "gift_box" || !e.gift || e.status === "removed" || e.status === "unsubscribed") continue;
    const pieces = e.gift.items.map((i) => `${i.quantity} x ${i.title}${i.variantTitle && i.variantTitle !== "Default" ? ` (${i.variantTitle})` : ""}`).sort();
    const key = `${e.gift.boxId}|${pieces.join("|")}`;
    const cur = m.get(key);
    if (cur) cur.count++; else m.set(key, { boxId: e.gift.boxId, pieces, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

/** Pieces most often chosen inside gift boxes: demand that a stand-alone waiting list does not show. */
export function giftPieceDemand(entries: WaitEntry[]) {
  return tally(entries.flatMap((e) => (e.kind === "gift_box" && e.gift && e.status !== "removed" ? e.gift.items.flatMap((i) => Array(Math.max(1, i.quantity)).fill(i.title) as string[]) : [])));
}

// ─── Export ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** CSV cell: quoted, and neutralised against spreadsheet formula injection (a leading = + - @ tab or CR). */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function waitlistCsv(rows: (WaitEntry & { id?: string; consentText?: string | null; source?: string })[]): string {
  const head = ["Date", "Email", "Kind", "Product", "Colour", "Size", "Gift box", "Gift pieces", "Marketing consent", "Source", "Status"];
  const lines = rows.map((r) => [
    r.createdAt ?? "", r.email, r.kind, r.productHandle ?? "", r.colour ?? "", r.size ?? "", r.gift?.boxId ?? "",
    r.gift ? r.gift.items.map((i) => `${i.quantity} x ${i.title}${i.variantTitle && i.variantTitle !== "Default" ? ` (${i.variantTitle})` : ""}`).join("; ") : "",
    r.consent ? "yes" : "no", r.source ?? "", r.status ?? "",
  ].map(csvCell).join(","));
  return [head.map(csvCell).join(","), ...lines].join("\r\n");
}
