import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseInventoryOp, parseMediaPatch, parseOrderAction, parseProductEdit, parseSettings, parseStatusPatch, sniffImage } from "@/lib/admin-commerce";
import { DEFAULT_SHIPPING, internationalEnabled, mergeShipping, parseShippingConfig, stripeShipping } from "@/lib/shipping-config";
import { adminAlert, contactAcknowledgement, orderConfirmation, shippingUpdate, waitlistMail, wholesaleAcknowledgement } from "@/lib/email-templates";
import { orderMailData, sessionDetails } from "@/lib/stripe-events";

const id = "123e4567-e89b-42d3-a456-426614174000";

describe("every admin API route is behind withAdmin", () => {
  const root = join(process.cwd(), "src/app/api/admin");
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : f === "route.ts" && files.push(p); } };
  walk(root);
  it("has routes to check", () => expect(files.length).toBeGreaterThanOrEqual(10));
  for (const f of files) it(f.replace(process.cwd() + "/", ""), () => {
    const src = readFileSync(f, "utf8");
    const handlers = [...src.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    expect(handlers.length).toBeGreaterThan(0);
    // Each exported handler must delegate to withAdmin as its first statement.
    for (const h of handlers) expect(src).toMatch(new RegExp(`export async function ${h}\\([^)]*\\) \\{\\s*return withAdmin\\(`));
  });
});

describe("order actions", () => {
  it("requires a real order id and a known action", () => {
    expect(parseOrderAction({ id: "x", action: "note" }).ok).toBe(false);
    expect(parseOrderAction({ id, action: "refund" }).ok).toBe(false);
    expect(parseOrderAction({ id, action: "note", note: "hi" }).ok).toBe(true);
  });
  it("tracking links must be https and statuses known", () => {
    expect(parseOrderAction({ id, action: "fulfil", status: "shipped", trackingUrl: "http://evil.example" }).ok).toBe(false);
    expect(parseOrderAction({ id, action: "fulfil", status: "shipped", trackingUrl: "javascript:alert(1)" }).ok).toBe(false);
    expect(parseOrderAction({ id, action: "fulfil", status: "lost" }).ok).toBe(false);
    expect(parseOrderAction({ id, action: "fulfil", status: "shipped", trackingUrl: "https://track.example/abc", carrier: "Royal Mail" }).ok).toBe(true);
  });
});

describe("inventory operations", () => {
  const adj = { op: "adjust", variantId: id, reason: "count" };
  it("rejects negative set, fractional and absurd values", () => {
    expect(parseInventoryOp({ ...adj, mode: "set", value: -1 }).ok).toBe(false);
    expect(parseInventoryOp({ ...adj, mode: "set", value: 1.5 }).ok).toBe(false);
    expect(parseInventoryOp({ ...adj, mode: "delta", value: 10_000_000 }).ok).toBe(false);
    expect(parseInventoryOp({ ...adj, mode: "delta", value: -3 }).ok).toBe(true);
    expect(parseInventoryOp({ ...adj, mode: "set", value: 12 }).ok).toBe(true);
  });
  it("sale is not an allowed manual reason (sales come only from checkout)", () => { expect(parseInventoryOp({ ...adj, mode: "set", value: 1, reason: "sale" }).ok).toBe(false); });
  it("validates shipments", () => {
    expect(parseInventoryOp({ op: "incoming", variantId: id, quantity: 0 }).ok).toBe(false);
    expect(parseInventoryOp({ op: "incoming", variantId: id, quantity: 20, eta: "2027-01-31" }).ok).toBe(true);
    expect(parseInventoryOp({ op: "receive", id: "nope" }).ok).toBe(false);
    expect(parseInventoryOp({ op: "drop table" }).ok).toBe(false);
  });
});

describe("catalogue edits", () => {
  it("validates prices in pence, SKUs and status", () => {
    expect(parseProductEdit({ handle: "x", variants: [{ id, price: "24.999" }] }).ok).toBe(false);
    expect(parseProductEdit({ handle: "x", variants: [{ id, price: -2 }] }).ok).toBe(false);
    expect(parseProductEdit({ handle: "x", variants: [{ id, price: 99999 }] }).ok).toBe(false);
    expect(parseProductEdit({ handle: "x", variants: [{ id, sku: "bad sku!" }] }).ok).toBe(false);
    expect(parseProductEdit({ handle: "x", status: "deleted" }).ok).toBe(false);
    const ok = parseProductEdit({ handle: "x", title: " Thobe ", status: "active", variants: [{ id, price: "49.99", sku: "THB-WHT-M" }] });
    expect(ok.ok && ok.row.patch.title).toBe("Thobe");
    expect(ok.ok && ok.row.variants[0].patch).toEqual({ price_amount: 49.99, sku: "THB-WHT-M" });
  });
  it("cannot change availability switches (those have their own rules)", () => {
    const r = parseProductEdit({ handle: "x", title: "T", purchasable: true, lifecycle: "live" });
    expect(r.ok && Object.keys(r.row.patch)).toEqual(["title"]);
  });
});

describe("media and settings", () => {
  it("identifies images by their bytes, not their name", () => {
    expect(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<?php system($_GET[0]); ?>"))).toBeNull();
  });
  it("media patches are role/alt/position only", () => {
    expect(parseMediaPatch({ id, role: "front", url: "https://evil.example" }).ok && Object.keys((parseMediaPatch({ id, role: "front", url: "x" }) as { row: { patch: object } }).row.patch)).toEqual(["role"]);
    expect(parseMediaPatch({ id, role: "banner" }).ok).toBe(false);
  });
  it("only whitelisted settings keys can be written", () => {
    expect(parseSettings({ key: "config.home.sections", value: [] }).ok).toBe(false);
    expect(parseSettings({ key: "admins", value: {} }).ok).toBe(false);
    expect(parseSettings({ key: "config.announcement", value: { enabled: true, text: "" } }).ok).toBe(false);
    expect(parseSettings({ key: "config.announcement", value: { enabled: true, text: "Hi", href: "javascript:alert(1)" } }).ok).toBe(false);
    expect(parseSettings({ key: "config.announcement", value: { enabled: true, text: "Hi", href: "/pages/shipping" } }).ok).toBe(true);
  });
  it("status patches are per record kind", () => {
    expect(parseStatusPatch("review", { id, status: "approved" }).ok).toBe(true);
    expect(parseStatusPatch("review", { id, status: "won" }).ok).toBe(false);
    expect(parseStatusPatch("subscriber", { id, status: "subscribed" }).ok).toBe(false);
  });
});

describe("shipping configuration", () => {
  it("defaults to the UK only, provisional, no delivery estimate", () => {
    expect(DEFAULT_SHIPPING).toMatchObject({ countries: ["GB"], internationalPriceGBP: null, deliveryDays: null, approved: false });
    expect(internationalEnabled(DEFAULT_SHIPPING)).toBe(false);
  });
  it("refuses other countries without an international price", () => {
    expect(parseShippingConfig({ ...DEFAULT_SHIPPING, countries: ["GB", "FR"] }).ok).toBe(false);
    expect(parseShippingConfig({ ...DEFAULT_SHIPPING, countries: ["GB", "XX"], internationalPriceGBP: 9 }).ok).toBe(false);
    expect(parseShippingConfig({ ...DEFAULT_SHIPPING, countries: ["GB", "FR"], internationalPriceGBP: 9.5 }).ok).toBe(true);
    expect(parseShippingConfig({ ...DEFAULT_SHIPPING, deliveryDays: { min: 5, max: 2 } }).ok).toBe(false);
  });
  it("a corrupt stored value falls back to the defaults rather than breaking checkout", () => {
    expect(mergeShipping({ freeThresholdGBP: "lots" })).toEqual(DEFAULT_SHIPPING);
    expect(mergeShipping(null)).toEqual(DEFAULT_SHIPPING);
  });
  it("Stripe gets exactly the configured countries, free above the threshold, and no estimate unless configured", () => {
    const below = stripeShipping(DEFAULT_SHIPPING, 1000);
    expect(below.allowedCountries).toEqual(["GB"]);
    expect(below.expected.shippingPence).toBe(Math.round(DEFAULT_SHIPPING.ukStandardPriceGBP * 100));
    expect(JSON.stringify(below.options)).not.toMatch(/delivery_estimate/);
    expect(stripeShipping(DEFAULT_SHIPPING, DEFAULT_SHIPPING.freeThresholdGBP * 100).expected.shippingPence).toBe(0);
    const est = stripeShipping({ ...DEFAULT_SHIPPING, deliveryDays: { min: 2, max: 4 } }, 1000);
    expect(JSON.stringify(est.options)).toMatch(/delivery_estimate/);
  });
});

describe("transactional email", () => {
  const data = orderMailData({ order_number: 1042, customer_name: "Amina K", items: { lines: [{ name: "Cotton kufi", quantity: 2, unitPence: 1499 }, { name: "Gift box: Medium", quantity: 1, unitPence: 0 }], bundles: [{ boxId: "medium", copies: 1, message: "Eid Mubarak <b>x</b>", unitPence: 0, components: [{ title: "Prayer mat", quantity: 1 }] }] }, total_pence: 3393, shipping_pence: 395, discount_pence: 0, shipping_address: { line1: "1 Test St", city: "London", postal_code: "N1 1AA", country: "GB" } });
  it("order confirmation has an order number, the lines, and no marketing", () => {
    const m = orderConfirmation(data);
    expect(m.subject).toContain("1042");
    expect(m.text).toContain("Cotton kufi");
    expect(m.text).toContain("Prayer mat");
    expect(m.html).toContain("Cotton kufi");
    expect(`${m.html} ${m.text}`).not.toMatch(/\b\d+% off|sale ends|limited time|unsubscribe|newsletter/i);
  });
  it("escapes customer-supplied text in HTML", () => {
    const m = orderConfirmation(data);
    expect(m.html).not.toContain("<b>x</b>");
    expect(m.html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(contactAcknowledgement({ name: "<script>", message: "<img src=x onerror=alert(1)>" }).html).not.toMatch(/<script>|<img src=x/);
  });
  it("sender is never a personal address and no template promises a delivery time", () => {
    const all = [orderConfirmation(data), shippingUpdate({ orderNumber: 1, carrier: "Royal Mail", trackingNumber: "AB123", trackingUrl: "https://t.example/AB123" }), contactAcknowledgement({ message: "hello there" }), wholesaleAcknowledgement({ name: "A" }), waitlistMail("You are on the list.", "Waiting list"), adminAlert({ subject: "Order 1001 needs attention", lines: ["The stock was sold elsewhere."] })];
    for (const m of all) { expect(`${m.html}${m.text}`).not.toMatch(/gmail\.com|vmorucci/i); expect(`${m.html}${m.text}`).not.toMatch(/within \d+ (working )?days|next[- ]day|guaranteed/i); expect(m.html).toMatch(/<html/i); expect(m.text.length).toBeGreaterThan(10); }
  });
});

describe("Stripe session mapping", () => {
  it("reads the shipping address from the newer and the older session shape", () => {
    const base = { id: "cs_1", amount_total: 3000, currency: "gbp", payment_intent: "pi_1", customer_details: { email: "a@example.invalid", name: "A" }, total_details: { amount_shipping: 395 } };
    const newer = sessionDetails({ ...base, collected_information: { shipping_details: { name: "A", address: { country: "GB", line1: "1" } } } });
    const older = sessionDetails({ ...base, shipping_details: { name: "A", address: { country: "GB", line1: "1" } } });
    expect(newer.shipping_country).toBe("GB"); expect(older.shipping_country).toBe("GB");
    expect(newer).toMatchObject({ total_pence: 3000, shipping_pence: 395, discount_pence: 0, currency: "GBP", payment_intent: "pi_1" });
  });
});

import { parseContact } from "@/lib/contact";
describe("contact form", () => {
  it("needs a valid email and a real message; honeypot rejects bots", () => {
    expect(parseContact({ email: "nope", message: "hello there" }).ok).toBe(false);
    expect(parseContact({ email: "a@example.invalid", message: "hi" }).ok).toBe(false);
    expect(parseContact({ email: "a@example.invalid", message: "hello there", website: "http://spam" }).ok).toBe(false);
    const ok = parseContact({ email: "A@Example.invalid", message: "Where is my order?", topic: "order", orderRef: "#1042 <script>" });
    expect(ok.ok && ok.value).toMatchObject({ email: "a@example.invalid", topic: "order", orderRef: "#1042script" });
  });
  it("has no marketing field: a message never subscribes anyone", () => {
    const r = parseContact({ email: "a@example.invalid", message: "hello there", marketing: true, consent: true });
    expect(r.ok && Object.keys(r.value)).toEqual(["name", "email", "topic", "orderRef", "message"]);
  });
});

describe("direct photo uploads", async () => {
  const { parseMediaFinalize, parseMediaSign } = await import("@/lib/admin-commerce");
  const uid = "123e4567-e89b-42d3-a456-426614174000";
  it("signing accepts only images under the cap for a real product handle", () => {
    expect(parseMediaSign({ handle: "al-sitr", contentType: "image/webp", size: 12_000_000 }).ok).toBe(true);
    expect(parseMediaSign({ handle: "al-sitr", contentType: "image/svg+xml", size: 100 }).ok).toBe(false);
    expect(parseMediaSign({ handle: "al-sitr", contentType: "image/jpeg", size: 26 * 1024 * 1024 }).ok).toBe(false);
    expect(parseMediaSign({ handle: "../etc", contentType: "image/jpeg", size: 100 }).ok).toBe(false);
  });
  it("finalising only accepts a path under the same product with a generated name", () => {
    expect(parseMediaFinalize({ handle: "al-sitr", path: `al-sitr/${uid}.jpg`, role: "detail", replaceId: uid }).ok).toBe(true);
    expect(parseMediaFinalize({ handle: "al-sitr", path: `ar-rawdah/${uid}.jpg` }).ok).toBe(false);
    expect(parseMediaFinalize({ handle: "al-sitr", path: "al-sitr/../x.jpg" }).ok).toBe(false);
    expect(parseMediaFinalize({ handle: "al-sitr", path: `al-sitr/${uid}.jpg`, role: "banner" }).ok).toBe(false);
    expect(parseMediaFinalize({ handle: "al-sitr", path: `al-sitr/${uid}.jpg`, replaceId: "nope" }).ok).toBe(false);
  });
});
