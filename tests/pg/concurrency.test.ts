import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { commit, createTestDb, hasPg, heldUnits, makeHold, reserve, seedVariant, stock, type TestDb } from "./helpers";

/** Real parallel connections. Each `Promise.all` below opens that many simultaneous sessions against one PostgreSQL server. */
describe.skipIf(!hasPg)("stock under real concurrency (PostgreSQL, parallel connections)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(80); }, 120_000);
  afterAll(async () => { await db?.drop(); });

  const item = (variant_id: string, quantity: unknown = 1) => ({ variant_id, quantity });

  it("two customers race for the final unit: exactly one wins (repeated 25 times)", async () => {
    for (let round = 0; round < 25; round++) {
      const v = await seedVariant(db, "last-unit", { inv: 1 });
      const [a, b] = await Promise.all([reserve(db, `a-${round}-${v}`, [item(v)]), reserve(db, `b-${round}-${v}`, [item(v)])]);
      expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
      expect(await heldUnits(db, v)).toBe(1);
    }
  }, 60_000);

  it("40 simultaneous customers for 7 units: exactly 7 succeed, none oversell", async () => {
    const v = await seedVariant(db, "seven", { inv: 7 });
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => reserve(db, `c-${i}-${v}`, [item(v)])));
    expect(results.filter((r) => r.ok)).toHaveLength(7);
    expect(await heldUnits(db, v)).toBe(7);
    expect(results.filter((r) => !r.ok).every((r) => r.shortfalls?.[0].reason === "insufficient")).toBe(true);
  }, 60_000);

  it("an individual product and a gift box compete for the same SKU: they share one pool", async () => {
    for (let round = 0; round < 15; round++) {
      const shemagh = await seedVariant(db, "shemagh", { inv: 1 });
      // "single": the shemagh on its own. "box": the same shemagh as a gift-box component (one merged line per cart, as buildCheckoutLines sends it).
      const [single, box] = await Promise.all([reserve(db, `single-${round}-${shemagh}`, [item(shemagh)]), reserve(db, `box-${round}-${shemagh}`, [item(shemagh)])]);
      expect([single.ok, box.ok].filter(Boolean)).toHaveLength(1);
    }
  }, 60_000);

  it("many gift boxes containing the same pieces: bounded by the scarcer piece", async () => {
    const quran = await seedVariant(db, "quran", { inv: 3 });
    const mat = await seedVariant(db, "mat", { inv: 2 });
    const kufi = await seedVariant(db, "kufi", { inv: 10 });
    const carts = Array.from({ length: 12 }, (_, i) => reserve(db, `box-${i}-${quran}`, [item(kufi), item(mat), item(quran)]));
    const results = await Promise.all(carts);
    expect(results.filter((r) => r.ok)).toHaveLength(2);                      // the mat (2 units) is the limit
    expect(await heldUnits(db, mat)).toBe(2);
    expect(await heldUnits(db, quran)).toBe(2);                               // all-or-nothing: a failed box holds nothing
    expect(await heldUnits(db, kufi)).toBe(2);
  }, 60_000);

  it("carts that list the same SKUs in different orders never deadlock", async () => {
    const vs = await Promise.all([1, 2, 3, 4].map((i) => seedVariant(db, `dl-${i}`, { inv: 3 })));
    const make = (i: number) => {
      const order = i % 2 ? [...vs] : [...vs].reverse();
      return reserve(db, `dl-${i}-${vs[0]}`, order.slice(0, 2 + (i % 3)).map((v) => item(v)));
    };
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => make(i)));       // a deadlock would reject a promise
    expect(results.length).toBe(40);
    for (const v of vs) expect(await heldUnits(db, v)).toBeLessThanOrEqual(3);
  }, 60_000);

  it("reservations expire: an expired hold no longer blocks, and a late payment re-checks stock", async () => {
    const v = await seedVariant(db, "expiry", { inv: 1 });
    expect((await reserve(db, `e1-${v}`, [item(v)], 1)).ok).toBe(true);
    expect((await reserve(db, `e2-${v}`, [item(v)])).ok).toBe(false);                      // held
    await db.q("update stock_reservations set expires_at = now() - interval '1 minute' where ref = $1", [`e1-${v}`]);
    expect((await reserve(db, `e3-${v}`, [item(v)])).ok).toBe(true);                       // expired hold released the unit

    // the first customer pays late: the unit now belongs to e3, so e1 must be flagged, not silently oversold
    await makeHold(db, `e1-${v}`, [{ variantId: v, quantity: 1 }]);
    const late = await commit(db, `e1-${v}`, `cs_late_${v}`, { email: "late@example.invalid", total_pence: 2499 + 395, shipping_pence: 395 });
    expect(late.ok).toBe(false);
    expect(late.reasons).toContain("oversold");
    expect(await stock(db, v)).toBe(1);                                                    // stock was NOT driven negative or taken twice
    const o = await db.one<{ needs_review: boolean; review_reason: string }>("select needs_review, review_reason from orders where stripe_session_id = $1", [`cs_late_${v}`]);
    expect(o.needs_review).toBe(true);
  }, 60_000);

  it("an expired hold whose stock is still free commits normally", async () => {
    const v = await seedVariant(db, "late-ok", { inv: 3 });
    await reserve(db, `h-${v}`, [item(v, 2)], 1);
    await db.q("update stock_reservations set expires_at = now() - interval '1 minute' where ref = $1", [`h-${v}`]);
    await makeHold(db, `h-${v}`, [{ variantId: v, quantity: 2 }]);
    const r = await commit(db, `h-${v}`, `cs_ok_${v}`, { email: "a@example.invalid", total_pence: 4998 + 395, shipping_pence: 395 });
    expect(r.ok).toBe(true);
    expect(await stock(db, v)).toBe(1);
  });

  it("duplicate Stripe webhook deliveries (12 at once): one order, stock decremented once", async () => {
    const a = await seedVariant(db, "dup-a", { inv: 5 });
    const b = await seedVariant(db, "dup-b", { inv: 5 });
    const ref = `dup-${a}`;
    await reserve(db, ref, [item(a, 2), item(b, 1)]);
    const sub = await makeHold(db, ref, [{ variantId: a, quantity: 2 }, { variantId: b, quantity: 1 }], { shippingPence: 395, allowedCountries: ["GB"] });
    const details = { email: "Buyer@Example.invalid", name: "Test Buyer", total_pence: sub + 395, shipping_pence: 395, payment_intent: `pi_${a}`, shipping_country: "GB" };
    const results = await Promise.all(Array.from({ length: 12 }, () => commit(db, ref, `cs_dup_${a}`, details)));
    expect(results.filter((r) => r.created === true)).toHaveLength(1);
    expect(results.every((r) => r.order_id === results[0].order_id)).toBe(true);
    expect(await stock(db, a)).toBe(3);
    expect(await stock(db, b)).toBe(4);
    expect((await db.one<{ n: string }>("select count(*)::text n from orders where stripe_session_id = $1", [`cs_dup_${a}`])).n).toBe("1");
    expect((await db.one<{ n: string }>("select count(*)::text n from order_items where order_id = $1", [results[0].order_id]).then((r) => r)).n).toBe("2");
    const c = await db.one<{ orders_count: number; email: string }>("select orders_count, email from customers where email = 'buyer@example.invalid'");
    expect(c.orders_count).toBe(1);
    expect((await db.one<{ n: string }>("select count(*)::text n from inventory_adjustments where ref = $1 and reason = 'sale'", [ref])).n).toBe("2");
    const o = await db.one<{ payment_status: string; status: string; needs_review: boolean }>("select payment_status, status, needs_review from orders where stripe_session_id = $1", [`cs_dup_${a}`]);
    expect(o).toEqual({ payment_status: "paid", status: "paid", needs_review: false });
  }, 60_000);

  it("gift box components are stored with the order, quantities multiplied by the number of boxes", async () => {
    const q = await seedVariant(db, "box-q", { inv: 4 });
    const k = await seedVariant(db, "box-k", { inv: 4 });
    const ref = `bx-${q}`;
    await reserve(db, ref, [item(q, 2), item(k, 4)]);
    const bundle = { boxId: "large", presetKey: "essentials", copies: 2, message: "Eid Mubarak", unitPence: 8000, savingPence: 0, components: [{ variantId: q, title: "Quran", quantity: 1, category: "quran" }, { variantId: k, title: "Kufi", quantity: 2, category: "kufi" }] };
    await db.q("insert into checkout_holds (ref, cart, total_pence, expires_at) values ($1,$2::jsonb,16000, now() + interval '30 minutes')", [ref, JSON.stringify({ lines: [], bundles: [bundle] })]);
    const r = await commit(db, ref, `cs_box_${q}`, { email: "g@example.invalid", total_pence: 16395, shipping_pence: 395 });
    expect(r.ok).toBe(true);
    const items = await db.q<{ title: string; quantity: number; bundle_id: string }>("select title, quantity, bundle_id from order_items where order_id = $1 order by title", [r.order_id]);
    expect(items.map((i) => [i.title, i.quantity])).toEqual([["box-k", 4], ["box-q", 2]]);
    expect(items.every((i) => i.bundle_id)).toBe(true);
    expect((await db.one<{ message: string; copies: number }>("select message, copies from order_bundles where order_id = $1", [r.order_id]))).toEqual({ message: "Eid Mubarak", copies: 2 });
    expect(await stock(db, q)).toBe(2);
    expect(await stock(db, k)).toBe(0);
  });

  it("a mismatched amount, shipping charge or country flags the order for review", async () => {
    const v = await seedVariant(db, "flags", { inv: 3 });
    const ref = `fl-${v}`;
    await reserve(db, ref, [item(v)]);
    await makeHold(db, ref, [{ variantId: v, quantity: 1 }], { shippingPence: 395, allowedCountries: ["GB"] });
    const r = await commit(db, ref, `cs_fl_${v}`, { email: "f@example.invalid", total_pence: 100, shipping_pence: 0, shipping_country: "FR" });
    expect(r.ok).toBe(false);
    expect(new Set(r.reasons as string[])).toEqual(new Set(["amount_mismatch", "shipping_mismatch", "shipping_country"]));
  });

  it("invalid quantities and unavailable products are refused and hold nothing", async () => {
    const v = await seedVariant(db, "invalid", { inv: 5 });
    for (const bad of [0, -1, null]) {
      const r = await reserve(db, `bad-${String(bad)}-${v}`, [item(v, bad)]).catch(() => ({ ok: false }));
      expect(r.ok).toBe(false);
    }
    await expect(reserve(db, `bad-text-${v}`, [item(v, "abc")])).rejects.toThrow();            // an exception aborts the whole call: nothing is written
    expect(await heldUnits(db, v)).toBe(0);

    const soon = await seedVariant(db, "soon", { lifecycle: "coming_soon", inv: 5 });
    const off = await seedVariant(db, "off", { purchasable: false, inv: 5 });
    const draft = await seedVariant(db, "draft", { status: "draft", inv: 5 });
    const gone = await seedVariant(db, "gone", { inv: 0 });
    for (const [label, id] of [["coming_soon", soon], ["switch off", off], ["draft", draft]] as const) {
      const r = await reserve(db, `na-${label}-${id}`, [item(id)]);
      expect(r.ok, label).toBe(false);
      expect(r.shortfalls?.[0].reason, label).toBe("not_for_sale");
    }
    expect((await reserve(db, `na-gone-${gone}`, [item(gone)])).shortfalls?.[0].reason).toBe("sold_out");
    expect((await reserve(db, "na-unknown", [item("00000000-0000-0000-0000-000000000000")])).shortfalls?.[0].reason).toBe("unknown");
  });

  it("stock changes during checkout: an administrator cannot cut stock below what customers are paying for", async () => {
    const v = await seedVariant(db, "adjust", { inv: 3 });
    await reserve(db, `adj-${v}`, [item(v, 2)]);
    const low = (await db.one<{ r: { ok: boolean; error?: string; reserved?: number } }>("select adjust_inventory($1,'set',1,'correction','admin:test') r", [v])).r;
    expect(low).toMatchObject({ ok: false, error: "below_reserved", reserved: 2 });
    expect(await stock(db, v)).toBe(3);
    const fine = (await db.one<{ r: { ok: boolean } }>("select adjust_inventory($1,'set',2,'correction','admin:test') r", [v])).r;
    expect(fine.ok).toBe(true);
    const neg = (await db.one<{ r: { ok: boolean; error?: string } }>("select adjust_inventory($1,'delta',-9,'damaged','admin:test') r", [v])).r;
    expect(neg).toMatchObject({ ok: false, error: "negative" });
  });

  it("administrators and customers racing: stock never goes negative and never falls below held units", async () => {
    const v = await seedVariant(db, "race", { inv: 10 });
    const jobs: Promise<unknown>[] = [];
    for (let i = 0; i < 30; i++) jobs.push(reserve(db, `race-${i}-${v}`, [item(v)]));
    for (let i = 0; i < 15; i++) jobs.push(db.q("select adjust_inventory($1,'delta',-1,'damaged','admin:test')", [v]));
    await Promise.all(jobs);
    const inv = (await stock(db, v)) as number;
    expect(inv).toBeGreaterThanOrEqual(0);
    expect(await heldUnits(db, v)).toBeLessThanOrEqual(inv);
    const bad = await db.q<{ check_name: string; n: number }>("select check_name, n from inventory_integrity() where severity = 'error' and n > 0");
    expect(bad).toEqual([]);
  }, 60_000);

  it("webhook events are claimed exactly once, even when delivered 10 times in parallel", async () => {
    const claims = await Promise.all(Array.from({ length: 10 }, () => db.one<{ c: string }>("select claim_webhook_event('stripe','evt_parallel','checkout.session.completed','{}'::jsonb) c").then((r) => r.c)));
    expect(claims.filter((c) => c === "new")).toHaveLength(1);
    await db.q("select finish_webhook_event('stripe','evt_parallel',true)");
    expect((await db.one<{ c: string }>("select claim_webhook_event('stripe','evt_parallel','checkout.session.completed') c")).c).toBe("duplicate");
    // a failed event is offered again until it succeeds, and becomes 'dead' after 8 attempts
    await db.q("select claim_webhook_event('stripe','evt_fail','x')");
    await db.q("select finish_webhook_event('stripe','evt_fail',false,'boom')");
    expect((await db.one<{ c: string }>("select claim_webhook_event('stripe','evt_fail','x') c")).c).toBe("retry");
  });

  it("rate limiting is exact under parallel load", async () => {
    const hits = await Promise.all(Array.from({ length: 50 }, () => db.one<{ ok: boolean }>("select hit_rate_limit('k:waitlist:abc', 60, 10) ok").then((r) => r.ok)));
    expect(hits.filter(Boolean)).toHaveLength(10);
  });

  it("receiving an incoming delivery twice in parallel adds the stock once", async () => {
    const v = await seedVariant(db, "incoming", { inv: 2 });
    const inc = await db.one<{ id: string }>("insert into incoming_stock (variant_id, quantity, supplier) values ($1, 6, 'Test supplier') returning id", [v]);
    const rs = await Promise.all(Array.from({ length: 6 }, () => db.one<{ r: { ok: boolean } }>("select receive_incoming($1,'admin:test') r", [inc.id]).then((x) => x.r.ok)));
    expect(rs.filter(Boolean)).toHaveLength(1);
    expect(await stock(db, v)).toBe(8);
  });
});
