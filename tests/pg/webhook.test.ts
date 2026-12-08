/**
 * The real webhook handler (src/lib/stripe-events.ts) running against real PostgreSQL over separate connections: duplicate and
 * concurrent deliveries, two different events for one payment, a paid order whose stock was sold elsewhere, expiry, refunds,
 * and email idempotency. Skipped unless PG_TEST_URL is set (scripts/pg-test.sh).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, makeHold, reserve, seedVariant, stock, heldUnits, type TestDb } from "./helpers";
import { handleStripeEvent, type StripeDb, type Mailer } from "@/lib/stripe-events";

const d = hasPg ? describe : describe.skip;

/** Minimal supabase-js-shaped adapter over a pg pool: rpc() with named arguments, and the two from() chains the handler uses. */
function pgDb(db: TestDb): StripeDb {
  return {
    rpc: async (fn, args) => {
      try {
        const keys = Object.keys(args);
        const vals = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
        const r = await db.pool.query(`select ${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, vals);
        return { data: r.rows[0]?.r ?? null, error: null };
      } catch (e) { return { data: null, error: e }; }
    },
    from: (table: string) => ({
      update: (patch: Record<string, unknown>) => { const w: [string, unknown][] = []; const chain = { eq: (c: string, v: unknown) => { w.push([c, v]); return chain; }, then: (res: (v: unknown) => void) => { const ks = Object.keys(patch); db.pool.query(`update ${table} set ${ks.map((k, i) => `${k} = $${i + 1}`).join(", ")} where ${w.map(([c], i) => `${c} = $${ks.length + i + 1}`).join(" and ")}`, [...ks.map((k) => patch[k]), ...w.map(([, v]) => v)]).then(() => res({}), () => res({})); } }; return chain; },
      select: (cols: string) => ({ eq: (c: string, v: unknown) => {
        const rows = async () => (await db.pool.query(`select ${cols} from ${table} where ${c} = $1`, [v])).rows;
        return { single: async () => ({ data: (await rows())[0] ?? null }), maybeSingle: async () => ({ data: (await rows())[0] ?? null }), limit: async () => ({ data: await rows() }) };
      } }),
      insert: async (row: Record<string, unknown>) => {
        const ks = Object.keys(row);
        try { await db.pool.query(`insert into ${table} (${ks.join(", ")}) values (${ks.map((_, i) => `$${i + 1}`).join(", ")})`, ks.map((k) => row[k])); return { error: null }; } catch (e) { return { error: e }; }
      },
    }) as never,
  };
}

d("Stripe webhook handler on real PostgreSQL", () => {
  let db: TestDb; let sdb: StripeDb;
  const sent: { template: string; to: string; key: string }[] = [];
  const mail: Mailer = async (template, to, _m, key) => { if (!sent.some((s) => s.key === key)) sent.push({ template, to, key }); };
  beforeAll(async () => { db = await createTestDb(); sdb = pgDb(db); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  let n = 0;
  async function checkout(inv: number, qty = 1) {
    const v = await seedVariant(db, "wh", { inv });
    const id = ++n; const ref = `wh-${id}-${v.slice(0, 6)}`; const session = `cs_wh_${id}_${v.slice(0, 6)}`;
    expect((await reserve(db, ref, [{ variant_id: v, quantity: qty }])).ok).toBe(true);
    await makeHold(db, ref, [{ variantId: v, quantity: qty }], { shippingPence: 395, internationalPence: null, allowedCountries: ["GB"] });
    const object = { id: session, metadata: { hold_ref: ref }, payment_status: "paid", amount_total: 2499 * qty + 395, currency: "gbp", payment_intent: `pi_${session}`,
      customer_details: { email: "playwright-test@example.invalid", name: "Test Buyer" }, total_details: { amount_shipping: 395, amount_discount: 0 },
      collected_information: { shipping_details: { name: "Test Buyer", address: { line1: "1 Test Street", city: "London", postal_code: "N1 1AA", country: "GB" } } } };
    return { v, ref, session, object, ev: (type = "checkout.session.completed", id = `evt_${session}`) => ({ id, type, data: { object } }) };
  }
  const orders = async (session: string) => db.q<{ order_number: number; payment_status: string; needs_review: boolean; review_reason: string | null; shipping_country: string }>("select order_number, payment_status, needs_review, review_reason, shipping_country from orders where stripe_session_id=$1", [session]);

  it("a paid session creates one order, takes stock once and sends one confirmation", async () => {
    const c = await checkout(5, 2);
    const r = await handleStripeEvent(c.ev(), { db: sdb, mail, adminEmail: "ops@example.invalid" });
    expect(r).toMatchObject({ handled: true, action: "committed" });
    const o = await orders(c.session);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ payment_status: "paid", needs_review: false, shipping_country: "GB" });
    expect(await stock(db, c.v)).toBe(3);
    expect(await heldUnits(db, c.v)).toBe(0);
    const oid = (await db.one<{ id: string }>("select id from orders where stripe_session_id=$1", [c.session])).id;
    expect(sent.filter((s) => s.template === "order_confirmation" && s.key.endsWith(oid))).toHaveLength(1);
  });

  it("the same event delivered 10 times in parallel: one order, stock taken once", async () => {
    const c = await checkout(4, 1);
    const rs = await Promise.all(Array.from({ length: 10 }, () => handleStripeEvent(c.ev(), { db: sdb, mail })));
    expect(rs.every((r) => !r.error)).toBe(true);
    expect(await orders(c.session)).toHaveLength(1);
    expect(await stock(db, c.v)).toBe(3);
    const again = await handleStripeEvent(c.ev(), { db: sdb, mail });
    expect(again.action).toBe("duplicate");
  });

  it("two DIFFERENT events for one payment (completed + async_payment_succeeded) still make one order", async () => {
    const c = await checkout(4, 1);
    const rs = await Promise.all([handleStripeEvent(c.ev("checkout.session.completed", "evt_a_" + c.session), { db: sdb, mail }), handleStripeEvent(c.ev("checkout.session.async_payment_succeeded", "evt_b_" + c.session), { db: sdb, mail })]);
    expect(rs.every((r) => !r.error)).toBe(true);
    expect(await orders(c.session)).toHaveLength(1);
    expect(await stock(db, c.v)).toBe(3);
  });

  it("an expired session releases the held units and a later expiry event does nothing", async () => {
    const c = await checkout(3, 2);
    expect(await heldUnits(db, c.v)).toBe(2);
    expect(await handleStripeEvent(c.ev("checkout.session.expired"), { db: sdb, mail })).toMatchObject({ action: "released" });
    expect(await heldUnits(db, c.v)).toBe(0);
    expect(await stock(db, c.v)).toBe(3);
    expect(await handleStripeEvent(c.ev("checkout.session.expired"), { db: sdb, mail })).toMatchObject({ action: "duplicate" });
  });

  it("payment arriving after the hold expired and the stock was sold: order is recorded, flagged, and the owner is alerted", async () => {
    const c = await checkout(1, 1);
    await db.q("update stock_reservations set expires_at = now() - interval '1 minute' where ref=$1", [c.ref]);
    await db.q("update checkout_holds set expires_at = now() - interval '1 minute' where ref=$1", [c.ref]);
    // Someone else takes the last unit.
    const other = await reserve(db, "other-" + c.ref, [{ variant_id: c.v, quantity: 1 }]);
    expect(other.ok).toBe(true);
    const r = await handleStripeEvent(c.ev(), { db: sdb, mail, adminEmail: "ops@example.invalid" });
    expect(r.error).toBeUndefined();
    const o = await orders(c.session);
    expect(o).toHaveLength(1);
    expect(o[0].needs_review).toBe(true);
    expect(await stock(db, c.v)).toBeGreaterThanOrEqual(0);
    expect(sent.some((s) => s.template === "admin_alert")).toBe(true);
  });

  it("an order shipped abroad when only the UK is enabled is flagged for review", async () => {
    const c = await checkout(3, 1);
    const obj = c.object as { collected_information: { shipping_details: { address: { country: string } } } };
    obj.collected_information.shipping_details.address.country = "FR";
    const r = await handleStripeEvent(c.ev(), { db: sdb, mail });
    expect(r.error).toBeUndefined();
    const o = await orders(c.session);
    expect(o[0].needs_review).toBe(true);
    expect(o[0].review_reason).toMatch(/shipping_country/);
  });

  it("a wrong charged amount is flagged, not trusted", async () => {
    const c = await checkout(3, 1);
    (c.object as { amount_total: number }).amount_total = 1;
    await handleStripeEvent(c.ev(), { db: sdb, mail });
    expect((await orders(c.session))[0].review_reason).toMatch(/amount_mismatch/);
  });

  it("refunds are recorded cumulatively and a repeated refund event is harmless", async () => {
    const c = await checkout(3, 1);
    await handleStripeEvent(c.ev(), { db: sdb, mail });
    const refund = (id: string, amount: number) => ({ id, type: "charge.refunded", data: { object: { payment_intent: `pi_${c.session}`, amount_refunded: amount } } });
    await handleStripeEvent(refund("evt_r1_" + c.session, 1000), { db: sdb, mail });
    await handleStripeEvent(refund("evt_r2_" + c.session, 1000), { db: sdb, mail });
    expect((await db.one<{ refunded_pence: number; payment_status: string }>("select refunded_pence, payment_status from orders where stripe_session_id=$1", [c.session]))).toMatchObject({ refunded_pence: 1000, payment_status: "partially_refunded" });
    await handleStripeEvent(refund("evt_r3_" + c.session, 2894), { db: sdb, mail });
    expect((await db.one<{ payment_status: string }>("select payment_status from orders where stripe_session_id=$1", [c.session])).payment_status).toBe("refunded");
  });

  it("an email failure never fails the webhook", async () => {
    const c = await checkout(3, 1);
    const bad: Mailer = async () => { throw new Error("smtp down"); };
    const r = await handleStripeEvent(c.ev(), { db: sdb, mail: bad });
    expect(r.error).toBeUndefined();
    expect(await orders(c.session)).toHaveLength(1);
  });

  describe("marketing attribution (one record per order, consent-gated, authoritative orders)", () => {
    const touches = async (session: string) => db.q<{ source: string | null; medium: string | null; campaign: string | null; utm_content: string | null; utm_term: string | null; creator_code: string | null }>("select t.source, t.medium, t.campaign, t.utm_content, t.utm_term, t.creator_code from attribution_touches t join orders o on o.id = t.order_id where o.stripe_session_id = $1", [session]);
    it("records the UTM tags the checkout carried, once, even when the event is delivered 8 times in parallel", async () => {
      const c = await checkout(5);
      c.object.metadata = { ...c.object.metadata, utm_source: "instagram", utm_medium: "social", utm_campaign: "ramadan_reel_1", utm_content: "thobe_white", utm_term: "saudi thobe" } as never;
      await Promise.all(Array.from({ length: 8 }, () => handleStripeEvent(c.ev(), { db: sdb, mail })));
      expect(await touches(c.session)).toEqual([{ source: "instagram", medium: "social", campaign: "ramadan_reel_1", utm_content: "thobe_white", utm_term: "saudi thobe", creator_code: null }]);
    });
    it("a visitor who declined analytics (no tags) leaves the order unattributed: no record is invented", async () => {
      const c = await checkout(5);
      await handleStripeEvent(c.ev(), { db: sdb, mail });
      expect(await touches(c.session)).toEqual([]);
    });
    it("an agreed creator code wins the channel and keeps the UTM tags; an unapproved code is ignored", async () => {
      await db.pool.query("insert into creators (code, name, platform, status, commission_bps) values ('amina_k','Amina K','instagram','agreed',1000), ('paused_c','Paused','instagram','prospect',null) on conflict do nothing");
      const a = await checkout(5);
      a.object.metadata = { ...a.object.metadata, creator_code: "amina_k", utm_campaign: "eid" } as never;
      await handleStripeEvent(a.ev(), { db: sdb, mail });
      expect(await touches(a.session)).toEqual([{ source: "creator", medium: "referral", campaign: "eid", utm_content: null, utm_term: null, creator_code: "amina_k" }]);
      const b = await checkout(5);
      b.object.metadata = { ...b.object.metadata, creator_code: "paused_c" } as never;
      await handleStripeEvent(b.ev(), { db: sdb, mail });
      expect(await touches(b.session)).toEqual([]);
    });
  });

  it("a database failure answers with an error so Stripe retries, and the retry succeeds", async () => {
    const c = await checkout(3, 1);
    const flaky: StripeDb = { ...sdb, rpc: async (fn, args) => (fn === "commit_checkout" ? { data: null, error: new Error("connection reset") } : sdb.rpc(fn, args)) };
    expect((await handleStripeEvent(c.ev(), { db: flaky, mail })).error).toBeTruthy();
    expect(await orders(c.session)).toHaveLength(0);
    expect((await handleStripeEvent(c.ev(), { db: sdb, mail })).action).toBe("committed");
    expect(await orders(c.session)).toHaveLength(1);
  });
});
