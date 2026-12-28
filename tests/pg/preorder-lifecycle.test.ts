/**
 * Pre-order lifecycle on real PostgreSQL with the real webhook handler and SYNTHETIC Stripe events (no Stripe call is made):
 * allocate -> paid (commit) -> duplicate delivery -> expired checkout -> partial refund -> full refund, reconciling the capacity ledger at every step.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, makeHold, reserve, seedVariant, type TestDb } from "./helpers";
import { handleStripeEvent, type Mailer } from "@/lib/stripe-events";
import { pgDb } from "./pg-stripe-db";

describe.skipIf(!hasPg)("pre-order lifecycle (synthetic Stripe events, real PostgreSQL)", () => {
  let db: TestDb; let v: string; const sent: { template: string; key: string }[] = [];
  const mail: Mailer = async (template, _to, _m, key) => { if (!sent.some((s) => s.key === key)) sent.push({ template, key }); };
  beforeAll(async () => {
    db = await createTestDb(10); v = await seedVariant(db, "pre", { inv: null, preorder: true });
    await db.q("insert into preorder_capacity (variant_id, capacity) values ($1, 3)", [v]);
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const allocated = async () => (await db.one<{ allocated: number }>("select allocated from preorder_capacity where variant_id=$1", [v])).allocated;
  const heldSum = async () => Number((await db.one<{ s: string }>("select coalesce(sum(quantity),0) s from preorder_allocations where variant_id=$1 and status='held'", [v])).s);
  const reconciled = async () => { expect(await allocated()).toBe(await heldSum()); };

  async function start(n: number, qty = 1) {
    const ref = `pre-ref-${n}-aaaa`; const session = `cs_test_pre_${n}`;
    expect((await db.one<{ r: { ok: boolean } }>("select preorder_allocate($1,$2::jsonb) as r", [ref, JSON.stringify([{ variant_id: v, quantity: qty }])])).r.ok).toBe(true);
    expect((await reserve(db, ref, [{ variant_id: v, quantity: qty }])).ok).toBe(true);
    await makeHold(db, ref, [{ variantId: v, quantity: qty, unitPence: 4499, name: "Djellaba" }], { shippingPence: 0, internationalPence: null, allowedCountries: ["GB"], preorder: { note: "Pre-order. Estimated delivery from 1 March 2027." } });
    const object = { id: session, metadata: { hold_ref: ref, preorder: "1" }, payment_status: "paid", amount_total: 4499 * qty, currency: "gbp", payment_intent: `pi_${session}`,
      customer_details: { email: "synthetic-buyer@example.invalid", name: "Synthetic Buyer" }, total_details: { amount_shipping: 0, amount_discount: 0 },
      collected_information: { shipping_details: { name: "Synthetic Buyer", address: { line1: "1 Test Street", city: "London", postal_code: "N1 1AA", country: "GB" } } } };
    return { ref, session, object, ev: (type: string, id = `evt_${type}_${session}`, o: Record<string, unknown> = object) => ({ id, type, data: { object: o } }) };
  }
  const deps = () => ({ db: pgDb(db), mail, adminEmail: "ops@example.invalid" });

  it("a paid pre-order commits, keeps its capacity, and sends one pre-order confirmation", async () => {
    const c = await start(1);
    expect(await allocated()).toBe(1);
    expect(await handleStripeEvent(c.ev("checkout.session.completed"), deps())).toMatchObject({ handled: true, action: "committed" });
    expect(await allocated()).toBe(1); await reconciled(); expect(sent.filter((s) => s.template === "order_confirmation")).toHaveLength(1);
    // duplicate delivery: no second order, no second confirmation, capacity unchanged
    expect(await handleStripeEvent(c.ev("checkout.session.completed"), deps())).toMatchObject({ action: "duplicate" });
    expect((await db.one<{ n: string }>("select count(*) n from orders where stripe_session_id=$1", [c.session])).n).toBe("1");
    expect(await allocated()).toBe(1); expect(sent.filter((s) => s.template === "order_confirmation")).toHaveLength(1);
    const ord = await db.one<{ items: { preorder?: { note: string } } }>("select items from orders where stripe_session_id=$1", [c.session]);
    expect(ord.items.preorder?.note).toMatch(/1 March 2027/);
  });
  it("an expired or failed checkout returns its capacity", async () => {
    const c = await start(2, 2); expect(await allocated()).toBe(3);
    expect(await handleStripeEvent(c.ev("checkout.session.expired", "evt_exp_2", { id: c.session, metadata: { hold_ref: c.ref } }), deps())).toMatchObject({ action: "released" });
    expect(await allocated()).toBe(1); await reconciled();
  });
  it("a partial refund keeps the capacity; a full refund of the pre-order returns it", async () => {
    const pi = "pi_cs_test_pre_1";
    await handleStripeEvent({ id: "evt_ref_part", type: "charge.refunded", data: { object: { payment_intent: pi, amount: 4499, amount_refunded: 1000 } } }, deps());
    expect(await allocated()).toBe(1);
    await handleStripeEvent({ id: "evt_ref_full", type: "charge.refunded", data: { object: { payment_intent: pi, amount: 4499, amount_refunded: 4499 } } }, deps());
    expect(await allocated()).toBe(0); await reconciled();
    expect((await db.one<{ refunded_pence: number }>("select refunded_pence from orders where stripe_payment_intent=$1", [pi])).refunded_pence).toBe(4499);
    await handleStripeEvent({ id: "evt_ref_full_again", type: "charge.refunded", data: { object: { payment_intent: pi, amount: 4499, amount_refunded: 4499 } } }, deps());
    expect(await allocated()).toBe(0);                                                                           // repeat is harmless
  });
  it("the freed capacity can be sold again, and the limit still holds", async () => {
    await start(3, 3); expect(await allocated()).toBe(3);
    const r = await db.one<{ r: { ok: boolean; reason?: string } }>("select preorder_allocate($1,$2::jsonb) as r", ["pre-ref-4-aaaa", JSON.stringify([{ variant_id: v, quantity: 1 }])]);
    expect(r.r).toMatchObject({ ok: false, reason: "no_room" }); await reconciled();
  });
});
