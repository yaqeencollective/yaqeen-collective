/**
 * Pure parsers for Shopify admin exports (no network, no file access). Used by scripts/shopify-import.mjs and unit-tested with synthetic data.
 * Privacy: these keep the minimum needed. Orders keep NO name or address; customers keep NO address; nothing here is ever written to git.
 */
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

/** CSV text -> array of objects keyed by the header row (case and spacing preserved as exported). */
export function records(text) {
  const [head, ...rest] = parseCsv(text);
  if (!head) return [];
  const h = head.map((x) => x.trim());
  return rest.map((r) => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const get = (r, ...names) => { for (const n of names) if (r[n] !== undefined && r[n] !== "") return r[n]; return ""; };
export const pence = (v) => { const n = Number(String(v).replace(/[£,\s]/g, "")); return Number.isFinite(n) ? Math.round(n * 100) : 0; };
export const lowerEmail = (v) => String(v ?? "").trim().toLowerCase();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isoOrNull = (v) => { const t = Date.parse(v); return v && !Number.isNaN(t) ? new Date(t).toISOString() : null; };

/** Products export -> one entry per variant that states a SKU and/or a stock count. Variant key = option values joined " / " (or "Default"). */
export function productsFromCsv(text) {
  const out = []; let handle = "";
  for (const r of records(text)) {
    handle = get(r, "Handle") || handle;
    if (!handle) continue;
    const opts = [get(r, "Option1 Value"), get(r, "Option2 Value"), get(r, "Option3 Value")].filter((x) => x && x !== "Default Title");
    const qty = get(r, "Variant Inventory Qty");
    const tracked = get(r, "Variant Inventory Tracker") !== "";
    if (!get(r, "Variant SKU") && !qty && !get(r, "Option1 Value")) continue;   // an image-only continuation row
    out.push({ handle, variant: opts.length ? opts.join(" / ") : "Default", sku: get(r, "Variant SKU") || null, stock: tracked && /^-?\d+$/.test(qty) ? Math.max(0, Number(qty)) : null, price: get(r, "Variant Price") || null });
  }
  return out;
}

/** Customers export -> customers (no address) and marketing consent AS RECORDED BY SHOPIFY. Consent is reported, never assumed. */
export function customersFromCsv(text) {
  const out = []; const seen = new Set();
  for (const r of records(text)) {
    const email = lowerEmail(get(r, "Email"));
    if (!EMAIL.test(email) || seen.has(email)) continue;
    seen.add(email);
    const marketing = (get(r, "Accepts Email Marketing", "Email Marketing Status", "Email Marketing") || "").toLowerCase();
    out.push({
      email, name: [get(r, "First Name"), get(r, "Last Name")].filter(Boolean).join(" ") || null, phone: null,
      ordersCount: Number(get(r, "Total Orders", "Orders")) || 0, totalSpentPence: pence(get(r, "Total Spent")),
      acceptsMarketing: marketing === "yes" || marketing === "subscribed",
    });
  }
  return out;
}

/** Orders export -> historical orders (reporting only). Line items are folded into each order; names and addresses are dropped. */
export function ordersFromCsv(text) {
  const orders = new Map(); let cur = null;
  for (const r of records(text)) {
    const name = get(r, "Name");
    if (name && !orders.has(name)) {
      cur = { source_order: name, ordered_at: isoOrNull(get(r, "Created at")), email: lowerEmail(get(r, "Email")) || null, currency: get(r, "Currency") || "GBP",
        subtotal_pence: pence(get(r, "Subtotal")), shipping_pence: pence(get(r, "Shipping")), discount_pence: pence(get(r, "Discount Amount")), tax_pence: pence(get(r, "Taxes")), total_pence: pence(get(r, "Total")),
        financial_status: get(r, "Financial Status") || null, fulfilment_status: get(r, "Fulfillment Status") || null, items: [] };
      orders.set(name, cur);
    } else if (name) cur = orders.get(name);
    if (cur && get(r, "Lineitem name")) cur.items.push({ title: get(r, "Lineitem name"), sku: get(r, "Lineitem sku") || null, quantity: Number(get(r, "Lineitem quantity")) || 1, unit_pence: pence(get(r, "Lineitem price")) });
  }
  return [...orders.values()].filter((o) => o.ordered_at);
}
