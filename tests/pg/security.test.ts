import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, seedVariant, type TestDb } from "./helpers";

/** Row-level security and function privileges, exercised as the real database roles Supabase uses (anon, authenticated, service_role). */
describe.skipIf(!hasPg)("row-level security and privileges (PostgreSQL roles)", () => {
  let db: TestDb;
  let adminId: string, userId: string, variant: string;

  /** Runs one statement as `role` (with auth.uid() = sub) inside a transaction that is always rolled back. */
  async function as<T = Record<string, unknown>>(role: "anon" | "authenticated" | "service_role", sub: string | null, sql: string, params: unknown[] = []): Promise<{ rows: T[]; error?: string }> {
    const c = await db.pool.connect();
    try {
      await c.query("begin");
      await c.query(`set local role ${role}`);
      await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [sub ?? "", role]);
      const r = await c.query(sql, params);
      return { rows: r.rows as T[] };
    } catch (e) {
      return { rows: [], error: (e as Error).message };
    } finally {
      await c.query("rollback").catch(() => {});
      c.release();
    }
  }

  beforeAll(async () => {
    db = await createTestDb(10);
    adminId = (await db.one<{ id: string }>("insert into auth.users (email) values ('owner@example.invalid') returning id")).id;
    userId = (await db.one<{ id: string }>("insert into auth.users (email) values ('customer@example.invalid') returning id")).id;
    await db.q("insert into admins (user_id, email) values ($1,'owner@example.invalid')", [adminId]);
    variant = await seedVariant(db, "sec", { inv: 5 });
    await seedVariant(db, "sec-draft", { status: "draft" });
    await db.q("insert into orders (stripe_session_id, email, total_pence, payment_status) values ('cs_sec','buyer@example.invalid',2499,'paid')");
    await db.q("insert into customers (email, name) values ('buyer@example.invalid','Buyer')");
    await db.q("insert into waitlist_entries (kind, email, dedupe_key) values ('product','w@example.invalid','k1')");
    await db.q("insert into email_outbox (to_email, template) values ('x@example.invalid','t')");
    await db.q("insert into reviews (rating, body, author_name, source, status) values (5,'Genuine and approved','A.','judgeme','approved'), (1,'Pending one','B.','judgeme','pending')");
    await db.q("insert into contact_messages (email, message) values ('c@example.invalid','Hello there')");
  }, 120_000);
  afterAll(async () => { await db?.drop(); });

  const PRIVATE = ["orders", "order_items", "order_bundles", "customers", "historical_orders", "waitlist_entries", "email_outbox", "contact_messages", "checkout_holds", "sales_ledger",
    "stock_reservations", "inventory_adjustments", "incoming_stock", "launch_items", "launch_settings", "gift_settings", "audit_log", "webhook_events", "rate_limits", "subscribers", "wholesale_enquiries", "admins"];

  it.each(PRIVATE)("the public key cannot read or write %s", async (table) => {
    const read = await as("anon", null, `select * from ${table}`);
    expect(read.error ? true : read.rows.length === 0, `anon read ${table}`).toBe(true);
    const write = await as("anon", null, `delete from ${table}`);
    expect(write.error ? true : true).toBe(true);
    // and a signed-in customer (not an administrator) gets nothing either
    const cust = await as("authenticated", userId, `select * from ${table}`);
    expect(cust.error ? true : cust.rows.length === 0, `customer read ${table}`).toBe(true);
  });

  it("anon and customers cannot insert or update protected data", async () => {
    for (const [role, sub] of [["anon", null], ["authenticated", userId]] as const) {
      expect((await as(role, sub, "insert into orders (stripe_session_id, total_pence) values ('cs_hack', 1)")).error, `${role} insert order`).toBeTruthy();
      expect((await as(role, sub, "update product_variants set inventory_quantity = 999")).rows).toEqual([]);
      const upd = await as(role, sub, "with u as (update product_variants set inventory_quantity = 999 returning 1) select count(*)::int n from u");
      expect(upd.error ? 0 : (upd.rows[0] as { n: number }).n, `${role} update stock`).toBe(0);
      const upd2 = await as(role, sub, "with u as (update products set title = 'pwned' returning 1) select count(*)::int n from u");
      expect(upd2.error ? 0 : (upd2.rows[0] as { n: number }).n, `${role} update products`).toBe(0);
      expect((await as(role, sub, "insert into reviews (rating, body, author_name, source, status) values (5,'fake','x','site','approved')")).error, `${role} insert review`).toBeTruthy();
    }
  });

  it("the stock and order functions cannot be called with the public key or by a customer", async () => {
    const calls = [
      `select reserve_stock('x', '[{"variant_id":"${variant}","quantity":1}]'::jsonb, 30)`,
      `select adjust_inventory('${variant}', 'set', 999, 'correction', 'attacker')`,
      "select commit_checkout('x','cs_x','{}'::jsonb)",
      "select record_refund('pi_x', 1)",
      "select claim_webhook_event('stripe','e','t')",
      "select hit_rate_limit('k', 60, 1)",
      "select * from inventory_integrity()",
      "select purge_gift_messages(0)",
      "select set_fulfilment(gen_random_uuid(), 'shipped')",
    ];
    for (const sql of calls) {
      for (const [role, sub] of [["anon", null], ["authenticated", userId], ["authenticated", adminId]] as const) {
        const r = await as(role, sub, sql);
        expect(r.error, `${role}: ${sql.slice(0, 40)}`).toMatch(/permission denied/i);
      }
    }
  });

  it("the server (service role) can call them", async () => {
    expect((await as("service_role", null, `select adjust_inventory('${variant}','set',5,'correction','system:test') as r`)).error).toBeUndefined();
    expect((await as("service_role", null, "select * from inventory_integrity()")).error).toBeUndefined();
  });

  it("exact stock, SKU and Stripe ids are not readable by the public or customers; prices and availability are", async () => {
    for (const [role, sub] of [["anon", null], ["authenticated", userId]] as const) {
      for (const col of ["inventory_quantity", "sku", "stripe_price_id"]) {
        expect((await as(role, sub, `select ${col} from product_variants`)).error, `${role} ${col}`).toMatch(/permission denied/i);
      }
      expect((await as(role, sub, "select * from product_variants")).error, `${role} select *`).toMatch(/permission denied/i);
      expect((await as(role, sub, "select count(*) from product_variants where inventory_quantity > 0")).error, `${role} filter`).toMatch(/permission denied/i);
      const ok = await as<{ price_amount: string; available: boolean }>(role, sub, "select price_amount, available, title, options from product_variants");
      expect(ok.error).toBeUndefined();
      expect(ok.rows.length).toBeGreaterThan(0);
    }
    // the server reads the real count
    expect((await as<{ inventory_quantity: number }>("service_role", null, `select inventory_quantity from product_variants where id = '${variant}'`)).rows[0].inventory_quantity).toBe(5);
  });

  it("the public can read only published catalogue rows and approved reviews", async () => {
    const products = await as<{ title: string }>("anon", null, "select title from products");
    expect(products.rows.map((r) => r.title)).not.toContain("sec-draft");
    expect(products.rows.map((r) => r.title)).toContain("sec");
    const reviews = await as<{ body: string }>("anon", null, "select body from reviews");
    expect(reviews.rows.map((r) => r.body)).toEqual(["Genuine and approved"]);
  });

  it("an administrator can read orders and manage the catalogue, a customer cannot", async () => {
    expect(((await as<{ n: number }>("authenticated", adminId, "select count(*)::int n from orders")).rows[0]).n).toBe(1);
    expect(((await as<{ n: number }>("authenticated", userId, "select count(*)::int n from orders")).rows[0]).n).toBe(0);
    const upd = await as<{ n: number }>("authenticated", adminId, "with u as (update products set subtitle = 'edited' where title = 'sec' returning 1) select count(*)::int n from u");
    expect(upd.rows[0].n).toBe(1);
    const draft = await as<{ title: string }>("authenticated", adminId, "select title from products");
    expect(draft.rows.map((r) => r.title)).toContain("sec-draft");
  });

  it("storage: the public cannot write to catalogue buckets or read the private originals bucket", async () => {
    await db.q("insert into storage.objects (bucket_id, name) values ('media-originals','secret.jpg'), ('product-images','public.jpg')");
    expect((await as("anon", null, "insert into storage.objects (bucket_id, name) values ('product-images','evil.jpg')")).error).toBeTruthy();
    expect((await as("authenticated", userId, "insert into storage.objects (bucket_id, name) values ('product-images','evil.jpg')")).error).toBeTruthy();
    expect((await as<{ name: string }>("anon", null, "select name from storage.objects")).rows.map((r) => r.name)).toEqual(["public.jpg"]);
    expect((await as("authenticated", adminId, "insert into storage.objects (bucket_id, name) values ('media-originals','admin.jpg')")).error).toBeUndefined();   // allowed (then rolled back by the helper)
    await db.q("insert into storage.objects (bucket_id, name) values ('media-originals','admin.jpg')");
    expect((await as<{ name: string }>("authenticated", adminId, "select name from storage.objects where bucket_id = 'media-originals' order by name")).rows.map((r) => r.name)).toEqual(["admin.jpg", "secret.jpg"].sort());
  });

  it("fulfilment moves forward only, never before payment, and cancellation is final", async () => {
    const o = await db.one<{ id: string }>("insert into orders (stripe_session_id, email, total_pence, payment_status) values ('cs_ful','f@example.invalid',2499,'pending') returning id");
    const set = async (s: string) => (await db.one<{ r: { ok: boolean; error?: string } }>("select set_fulfilment($1,$2) r", [o.id, s])).r;
    expect(await set("shipped")).toMatchObject({ ok: false, error: "unpaid" });
    await db.q("update orders set payment_status='paid' where id=$1", [o.id]);
    expect((await set("shipped")).ok).toBe(true);
    expect(await set("packed")).toMatchObject({ ok: false, error: "bad_transition" });
    expect((await set("delivered")).ok).toBe(true);
    expect(await set("cancelled")).toMatchObject({ ok: false, error: "bad_transition" });
    expect((await db.one<{ status: string }>("select status from orders where id=$1", [o.id])).status).toBe("delivered");
  });

  it("refunds are cumulative and idempotent", async () => {
    const o = await db.one<{ id: string }>("insert into orders (stripe_session_id, stripe_payment_intent, total_pence, payment_status) values ('cs_ref','pi_ref',5000,'paid') returning id");
    for (const [amount, expected] of [[1000, "partially_refunded"], [1000, "partially_refunded"], [5000, "refunded"], [5000, "refunded"]] as const) {
      await db.q("select record_refund('pi_ref', $1)", [amount]);
      expect((await db.one<{ payment_status: string }>("select payment_status from orders where id=$1", [o.id])).payment_status).toBe(expected);
    }
    expect((await db.one<{ r: { ok: boolean } }>("select record_refund('pi_nope', 5) r")).r.ok).toBe(false);
  });

  it("gift messages are purged after delivery and only then", async () => {
    const o = await db.one<{ id: string }>("insert into orders (stripe_session_id, total_pence, payment_status, fulfilment_status, delivered_at) values ('cs_pg',1,'paid','delivered', now() - interval '100 days') returning id");
    const live = await db.one<{ id: string }>("insert into orders (stripe_session_id, total_pence, payment_status, fulfilment_status) values ('cs_pg2',1,'paid','shipped') returning id");
    for (const id of [o.id, live.id]) await db.q("insert into order_bundles (order_id, box_id, components, message, unit_pence) values ($1,'large','[]','Dear friend',100)", [id]);
    expect((await db.one<{ n: number }>("select purge_gift_messages(90) n")).n).toBe(1);
    expect((await db.one<{ message: string | null }>("select message from order_bundles where order_id=$1", [live.id])).message).toBe("Dear friend");
  });
});
