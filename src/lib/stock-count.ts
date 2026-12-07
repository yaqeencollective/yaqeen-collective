/**
 * Stock-count helpers for the founder dashboard. Pure (no I/O), shared by the browser screen and unit tests.
 * Nothing here invents a quantity: a count exists only when the founder typed or imported one.
 */

export type CountRow = {
  id: string;
  handle: string;
  product: string;
  variant: string;
  sku: string | null;
  lifecycle: string;
  /** Live, active and purchasing switched on: the product may be sold once its stock is counted. */
  sellable: boolean;
  onHand: number | null;
  reserved: number;
  threshold: number;
};

export type StockStatus = "not_for_sale" | "uncounted" | "out" | "low" | "in";

export const STATUS_LABEL: Record<StockStatus, string> = {
  not_for_sale: "Not on sale",
  uncounted: "Not counted: not for sale",
  out: "Sold out",
  low: "Low stock",
  in: "In stock",
};

/** What a customer would see for this variant right now. Uncounted stock is never sellable. */
export function statusOf(r: Pick<CountRow, "sellable" | "onHand" | "reserved" | "threshold" | "lifecycle">): StockStatus {
  if (!r.sellable) return "not_for_sale";
  if (r.onHand === null) return "uncounted";
  const available = Math.max(0, r.onHand - r.reserved);
  if (available <= 0) return "out";
  return available <= r.threshold ? "low" : "in";
}

export const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
export const MAX_COUNT = 100_000;

const abbr = (s: string, n: number) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, n);

/** A proposed SKU: YQ-<product>-<variant>. Only a starting point; the founder can edit it. `taken` is updated. */
export function proposeSku(handle: string, variantTitle: string, taken: Set<string>): string {
  const plain = variantTitle === "Default" || variantTitle === "Default Title";
  const base = `YQ-${abbr(handle, 12)}${plain ? "" : `-${abbr(variantTitle, 8)}`}`;
  let sku = base;
  let n = 2;
  while (taken.has(sku.toLowerCase())) sku = `${base}-${n++}`;
  taken.add(sku.toLowerCase());
  return sku;
}

/** A whole number from 0 to MAX_COUNT, or null when the text is not one. Empty text is "no entry". */
export function parseCount(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX_COUNT ? n : null;
}

// ---------------------------------------------------------------------------------------------------------------- CSV

const csvCell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  // A text cell starting with = + - @ would be run as a formula by a spreadsheet (CSV injection): prefix an apostrophe.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const CSV_HEAD = ["variant_id", "product", "variant", "sku", "on_hand", "counted"] as const;

/** The stock sheet. `counted` is left blank: the founder fills it in and imports the file. */
export function toCsv(rows: CountRow[]): string {
  const lines = [CSV_HEAD.join(",")];
  for (const r of rows) lines.push([r.id, r.product, r.variant, r.sku, r.onHand, ""].map((c) => csvCell(c as string | number | null)).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Minimal RFC 4180 parser (quoted cells, doubled quotes, CRLF or LF). Blank lines are dropped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

export type Change = { variantId: string; label: string; countBefore: number | null; countAfter?: number; skuBefore: string | null; skuAfter?: string };
export type ImportPlan = { changes: Change[]; skipped: { line: number; reason: string }[]; unchanged: number; error?: string };

/**
 * Turns an uploaded sheet into a reviewable list of changes. Rows match by `variant_id`, else by `sku`. Blank `counted` = leave the
 * count alone. Anything that cannot be matched or is not a whole number is skipped with a reason (never guessed).
 */
export function planImport(text: string, rows: CountRow[]): ImportPlan {
  const table = parseCsv(text);
  if (table.length < 2) return { changes: [], skipped: [], unchanged: 0, error: "The file has no rows. Export the sheet first, fill in the counted column, then import it." };
  const head = table[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  const iId = col("variant_id"), iSku = col("sku"), iCount = col("counted");
  if (iCount < 0 || (iId < 0 && iSku < 0)) return { changes: [], skipped: [], unchanged: 0, error: "The first row must include a counted column and either variant_id or sku. Use the exported sheet." };
  const byId = new Map(rows.map((r) => [r.id, r]));
  const bySku = new Map(rows.filter((r) => r.sku).map((r) => [r.sku!.toLowerCase(), r]));
  const taken = new Set(rows.filter((r) => r.sku).map((r) => r.sku!.toLowerCase()));
  const seen = new Set<string>();
  const out: ImportPlan = { changes: [], skipped: [], unchanged: 0 };
  for (let n = 1; n < table.length; n++) {
    const cells = table[n];
    const line = n + 1;
    const id = iId >= 0 ? (cells[iId] ?? "").trim() : "";
    const sku = iSku >= 0 ? (cells[iSku] ?? "").trim() : "";
    const target = (id && byId.get(id)) || (sku && bySku.get(sku.toLowerCase())) || null;
    if (!target) { out.skipped.push({ line, reason: "No matching variant" }); continue; }
    if (seen.has(target.id)) { out.skipped.push({ line, reason: "Variant appears twice in the file" }); continue; }
    seen.add(target.id);
    const raw = (cells[iCount] ?? "").trim();
    const change: Change = { variantId: target.id, label: `${target.product} · ${target.variant}`, countBefore: target.onHand, skuBefore: target.sku };
    if (raw !== "") {
      const count = parseCount(raw);
      if (count === null) { out.skipped.push({ line, reason: `"${raw.slice(0, 20)}" is not a whole number from 0 to ${MAX_COUNT.toLocaleString("en-GB")}` }); continue; }
      if (count !== target.onHand) change.countAfter = count;
    }
    // A sku typed in the sheet only counts when it differs and is valid and free.
    if (iSku >= 0 && iId >= 0 && sku && sku.toLowerCase() !== (target.sku ?? "").toLowerCase()) {
      if (!SKU_PATTERN.test(sku)) { out.skipped.push({ line, reason: "SKU may use letters, digits, dots, dashes and underscores (up to 40)" }); continue; }
      if (taken.has(sku.toLowerCase())) { out.skipped.push({ line, reason: `SKU ${sku} is already used` }); continue; }
      taken.add(sku.toLowerCase());
      change.skuAfter = sku;
    }
    if (change.countAfter === undefined && change.skuAfter === undefined) out.unchanged++;
    else out.changes.push(change);
  }
  return out;
}

/** What the founder still has to do before launch: how many sellable variants have no count. */
export function readiness(rows: CountRow[]) {
  const sellable = rows.filter((r) => r.sellable);
  const uncounted = sellable.filter((r) => r.onHand === null);
  return { sellable: sellable.length, counted: sellable.length - uncounted.length, uncounted: uncounted.length, missingSku: rows.filter((r) => r.sellable && !r.sku).length };
}
