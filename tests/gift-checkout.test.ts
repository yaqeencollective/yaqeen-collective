import { describe, expect, it, vi } from "vitest";
import raw from "../data/gifts.json";
import { localProvider } from "@/lib/commerce/adapters/local";
import { normalizeGiftConfig } from "@/lib/gifts/config";
import { buildCheckoutLines } from "@/lib/commerce/checkout";
import { bundleKey, splitBag } from "@/lib/gifts/bag";
import { handleStripeEvent } from "@/lib/stripe-events";
import type { Product } from "@/lib/commerce/types";

const off = normalizeGiftConfig(raw);
const on = normalizeGiftConfig({ ...raw, purchasingEnabled: true, boxes: raw.boxes.map((b) => ({ ...b, purchasable: true, pricePence: 500 })) });

async function live() {
  const all = await localProvider.getProducts();
  const shem = all.find((p) => p.giftCategory === "shemagh" && p.variants.some((v) => v.availableForSale))!;
  const kufi = all.find((p) => p.giftCategory === "kufi" && p.variants.some((v) => v.availableForSale))!;
  return { all, shem, kufi, sv: shem.variants.find((v) => v.availableForSale)!, kv: kufi.variants.find((v) => v.availableForSale)! };
}
const withStock = (all: Product[], variantId: string, inventory: number) => all.map((p) => ({ ...p, variants: p.variants.map((v) => (v.id === variantId ? { ...v, inventory } : v)) }));

describe("gift boxes at checkout (server authority)", () => {
  it("are refused while the master switch or the box switch is off, whatever the browser sends", async () => {
    const { all, sv } = await live();
    const bundles = [{ boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }], message: "", quantity: 1 }];
    const r = buildCheckoutLines([], all, { bundles, gifts: off });
    expect(r).toMatchObject({ ok: false, status: 409, error: "Gift boxes are not on sale yet." });
    const masterOff = normalizeGiftConfig({ ...raw, purchasingEnabled: false, boxes: raw.boxes.map((b) => ({ ...b, purchasable: true })) });
    expect(buildCheckoutLines([], all, { bundles, gifts: masterOff }).ok).toBe(false);
    const boxOff = normalizeGiftConfig({ ...raw, purchasingEnabled: true });
    expect(buildCheckoutLines([], all, { bundles, gifts: boxOff }).ok).toBe(false);
  });

  it("are re-priced server-side: browser prices, titles and totals are ignored", async () => {
    const { all, sv, kv, shem, kufi } = await live();
    const bundles = [{ boxId: "medium", presetKey: "essentials", items: [{ variantId: sv.id, quantity: 1 }, { variantId: kv.id, quantity: 1 }], message: "Eid Mubarak", quantity: 2, price: "0.01", total: 1, title: "Free" }];
    const r = buildCheckoutLines([], all, { bundles, gifts: on });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const unit = Math.round(Number(sv.price.amount) * 100) + Math.round(Number(kv.price.amount) * 100) + 500;
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatchObject({ quantity: 2, unitAmountPence: unit, name: "Gift box: Medium gift box" });
    expect(r.bundles[0]).toMatchObject({ boxId: "medium", copies: 2, message: "Eid Mubarak", unitPence: unit, savingPence: 0 });
    expect(r.bundles[0].components.map((c) => c.productHandle).sort()).toEqual([kufi.handle, shem.handle].sort());
    expect(r.bundles[0].presetKey).toBe("essentials"); // a known preset key is kept for reporting
    const r2 = buildCheckoutLines([], all, { bundles: [{ ...bundles[0], presetKey: "made-up" }], gifts: on });
    expect(r2.ok && r2.bundles[0].presetKey).toBeNull(); // an unknown key is dropped, never stored
  });

  it("an impossible box, an unknown variant, a bad quantity and an oversize message are refused", async () => {
    const { all, sv } = await live();
    const mk = (b: object) => buildCheckoutLines([], all, { bundles: [{ boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }], quantity: 1, ...b }], gifts: on });
    expect(mk({ items: [{ variantId: "nope", quantity: 1 }] }).ok).toBe(false);
    expect(mk({ quantity: 0 }).ok).toBe(false);
    expect(mk({ quantity: 11 }).ok).toBe(false);
    expect(mk({ boxId: "ghost" }).ok).toBe(false);
    expect(mk({ message: "x".repeat(500) }).ok).toBe(false);
    expect(mk({ items: [{ variantId: sv.id, quantity: 9 }] }).ok).toBe(false); // exceeds category / capacity
  });

  it("a box containing an upcoming piece cannot be bought, and is never described as sold out", async () => {
    const { all, sv } = await live();
    const quran = all.find((p) => p.giftCategory === "quran")!;
    const r = buildCheckoutLines([], all, { bundles: [{ boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }, { variantId: quran.variants[0].id, quantity: 1 }], quantity: 1 }], gifts: on });
    expect(r).toMatchObject({ ok: false, status: 409 });
    if (!r.ok) { expect(r.error).toMatch(/coming soon/i); expect(r.error).not.toMatch(/sold out/i); }
  });

  it("shared SKU: a shemagh bagged alone and inside a box draws on the same stock", async () => {
    const { all, sv } = await live();
    const stocked = withStock(all, sv.id, 2);
    const box = { boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }], quantity: 1 };
    expect(buildCheckoutLines([], stocked, { bundles: [box], gifts: on }).ok).toBe(true);
    expect(buildCheckoutLines([{ variantId: sv.id, quantity: 1 }], stocked, { bundles: [box], gifts: on }).ok).toBe(true);
    const over = buildCheckoutLines([{ variantId: sv.id, quantity: 2 }], stocked, { bundles: [box], gifts: on });
    expect(over).toMatchObject({ ok: false, status: 409 });
    if (!over.ok) {
      expect(over.error).toMatch(/not enough stock/);
      expect(over.error).not.toMatch(/\d/);   // the exact count is private
    }
    const twoBoxes = buildCheckoutLines([], stocked, { bundles: [{ ...box, quantity: 3 }], gifts: on });
    expect(twoBoxes.ok).toBe(false);
  });

  it("merged demand counts single lines and every copy of every box", async () => {
    const { all, sv } = await live();
    const r = buildCheckoutLines([{ variantId: sv.id, quantity: 2 }], all, { bundles: [{ boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }], quantity: 3 }], gifts: on });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.demand.get(sv.id)).toBe(5);
  });

  it("plain bags behave exactly as before, and an upcoming single item reads not available yet", async () => {
    const { all, sv } = await live();
    const ok = buildCheckoutLines([{ variantId: sv.id, quantity: 1 }], all);
    expect(ok.ok).toBe(true);
    const dj = all.find((p) => p.handle === "heavyweight-moroccan-djellaba")!;
    const bad = buildCheckoutLines([{ variantId: dj.variants[0].id, quantity: 1 }], all);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/not available to buy yet/);
    expect(buildCheckoutLines([], all).ok).toBe(false);
  });
});

describe("bag lines for boxes", () => {
  const b = { boxId: "medium", boxTitle: "Medium", items: [{ variantId: "a", productHandle: "x", title: "X", variantTitle: "Default", quantity: 1 }, { variantId: "b", productHandle: "y", title: "Y", variantTitle: "Default", quantity: 2 }], message: "hi" };
  it("the same configuration is the same line; any change is a different line", () => {
    expect(bundleKey(b)).toBe(bundleKey({ ...b, items: [...b.items].reverse() }));
    expect(bundleKey(b)).not.toBe(bundleKey({ ...b, message: "hello" }));
    expect(bundleKey(b)).not.toBe(bundleKey({ ...b, boxId: "large" }));
  });
  it("splitBag sends ids and quantities only, never prices", () => {
    const out = splitBag([{ variantId: "v1", quantity: 2 }, { variantId: bundleKey(b), quantity: 1, bundle: b }]);
    expect(out.items).toEqual([{ variantId: "v1", quantity: 2 }]);
    expect(out.bundles).toEqual([{ boxId: "medium", presetKey: undefined, items: [{ variantId: "a", quantity: 1 }, { variantId: "b", quantity: 2 }], message: "hi", quantity: 1 }]);
    expect(JSON.stringify(out)).not.toMatch(/price/);
  });
});

describe("Stripe events", () => {
  type Call = [string, unknown];
  const db = (commit: unknown = { ok: true, order_id: "o1", order_number: 1001, created: true, reasons: [] }) => {
    const calls: Call[] = [];
    return { calls, rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); return { data: fn === "claim_webhook_event" ? "process" : fn === "commit_checkout" ? commit : null, error: null }; },
      from: () => ({ update: (r: unknown) => { calls.push(["update", r]); return { eq: () => ({ eq: async () => ({}) }) }; }, select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) }) };
  };
  const session = { id: "cs_1", metadata: { hold_ref: "hold_1" }, customer_details: { email: "a@example.invalid" }, amount_total: 4500, currency: "gbp", total_details: { amount_shipping: 395 }, payment_status: "paid" };
  const ev = (type: string, object: Record<string, unknown>, id = "evt_1") => ({ id, type, data: { object } });
  const names = (c: Call[]) => c.map((x) => x[0]);

  it("a paid session claims the event, commits the hold with details, and finishes the event", async () => {
    const d = db();
    const r = await handleStripeEvent(ev("checkout.session.completed", session), { db: d as never });
    expect(r).toMatchObject({ handled: true, action: "committed", oversold: false, orderNumber: 1001 });
    expect(names(d.calls)).toEqual(["claim_webhook_event", "commit_checkout", "finish_webhook_event"]);
    expect(d.calls[1][1]).toMatchObject({ p_ref: "hold_1", p_stripe_session: "cs_1", p_details: { email: "a@example.invalid", total_pence: 4500, shipping_pence: 395, currency: "GBP" } });
  });
  it("an unpaid completed session does not commit", async () => {
    const d = db();
    expect((await handleStripeEvent(ev("checkout.session.completed", { ...session, payment_status: "unpaid" }), { db: d as never })).handled).toBe(false);
    expect(names(d.calls)).not.toContain("commit_checkout");
  });
  it("an expired session releases the hold; a session without a hold is ignored", async () => {
    const d = db();
    expect(await handleStripeEvent(ev("checkout.session.expired", session), { db: d as never })).toMatchObject({ action: "released" });
    expect(names(d.calls)).toEqual(["claim_webhook_event", "release_reservation", "preorder_release", "update", "finish_webhook_event"]);
    const d2 = db();
    expect(await handleStripeEvent(ev("checkout.session.completed", { id: "cs_2", metadata: {} }), { db: d2 as never })).toMatchObject({ action: "ignored" });
    expect(d2.calls).toHaveLength(0);
  });
  it("a duplicate event id does nothing", async () => {
    const d = db();
    const dup = { ...d, rpc: async (fn: string, a: unknown) => { d.calls.push([fn, a]); return { data: fn === "claim_webhook_event" ? "duplicate" : null, error: null }; } };
    expect(await handleStripeEvent(ev("checkout.session.completed", session), { db: dup as never })).toMatchObject({ action: "duplicate" });
    expect(names(d.calls)).toEqual(["claim_webhook_event"]);
  });
  it("flags an oversold commit and surfaces a database error for retry", async () => {
    const over = db({ ok: false, order_id: "o1", order_number: 1002, created: true, reasons: ["oversold"] });
    expect((await handleStripeEvent(ev("checkout.session.completed", session), { db: over as never })).oversold).toBe(true);
    const broken = { rpc: async (fn: string) => ({ data: fn === "claim_webhook_event" ? "process" : null, error: fn === "commit_checkout" ? new Error("x") : null }), from: vi.fn() };
    expect((await handleStripeEvent(ev("checkout.session.completed", session), { db: broken as never })).error).toBeTruthy();
  });
});

import { slimProduct } from "@/lib/gifts/slim";
import { evaluateSelection, pieceLabel } from "@/lib/gifts/engine";
import { bagReducer } from "@/context/bag-context";

describe("configurator parity and bag", () => {
  it("the browser's slim products evaluate identically to the server's full products", async () => {
    const { all, sv, kv } = await live();
    const sel = { boxId: "medium", items: [{ variantId: sv.id, quantity: 1 }, { variantId: kv.id, quantity: 1 }], message: "x" };
    const full = evaluateSelection(sel, all, on);
    const slim = evaluateSelection(sel, all.map(slimProduct), on);
    expect(JSON.stringify(slim)).toBe(JSON.stringify(full));
  });
  it("kufis of different colours are told apart; colour-option products are not doubled", async () => {
    const { all } = await live();
    const kufis = all.filter((p) => p.giftCategory === "kufi");
    expect(new Set(kufis.map((p) => pieceLabel(p, p.variants[0]))).size).toBe(kufis.length);
    const q = all.find((p) => p.giftCategory === "quran")!;
    expect(pieceLabel(q, q.variants[0])).toBe(q.title);
  });
  it("a gift box bag line merges only with an identical configuration", () => {
    const b = { boxId: "medium", boxTitle: "Medium", items: [{ variantId: "a", productHandle: "x", title: "X", variantTitle: "Default", quantity: 1 }], message: "" };
    const item = { variantId: bundleKey(b), productHandle: "gift-box", productTitle: "Gift box", price: { amount: "10.00", currencyCode: "GBP" }, bundle: b };
    let st = bagReducer({ items: [], isOpen: false }, { type: "ADD", item });
    st = bagReducer(st, { type: "ADD", item });
    expect(st.items).toHaveLength(1);
    expect(st.items[0].quantity).toBe(2);
    const other = { ...item, variantId: bundleKey({ ...b, message: "hi" }), bundle: { ...b, message: "hi" } };
    expect(bagReducer(st, { type: "ADD", item: other }).items).toHaveLength(2);
  });
});
