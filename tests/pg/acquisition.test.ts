import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/**
 * Migration 022 on real PostgreSQL (synthetic records only, in a throwaway database that is dropped afterwards):
 * the content calendar's database-level rules, the append-only history, one commission per order, safe gifting and admin-only access.
 */
describe.skipIf(!hasPg)("acquisition engine (PostgreSQL)", () => {
  let db: TestDb; let adminId: string; let userId: string; let creatorId: string; let orderId: string;
  async function as<T = Record<string, unknown>>(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<{ rows: T[]; error?: string }> {
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query(`set local role ${role}`); await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [sub ?? "", role]); return { rows: (await c.query(sql)).rows as T[] }; }
    catch (e) { return { rows: [], error: (e as Error).message }; } finally { await c.query("rollback").catch(() => {}); c.release(); }
  }
  const fails = async (sql: string, params: unknown[] = []) => { let msg = ""; try { await db.q(sql, params); } catch (e) { msg = (e as Error).message; } return msg; };
  const newItem = async (extra = "") => (await db.one<{ id: string }>(`insert into content_items (pillar, title ${extra ? "," + extra.split("=")[0] : ""}) values ('product_education', 'Test item' ${extra ? "," + extra.split("=")[1] : ""}) returning id`)).id;

  beforeAll(async () => {
    db = await createTestDb(5);
    adminId = (await db.one<{ id: string }>("insert into auth.users (email) values ('owner@example.invalid') returning id")).id;
    userId = (await db.one<{ id: string }>("insert into auth.users (email) values ('customer@example.invalid') returning id")).id;
    await db.q("insert into admins (user_id, email) values ($1,'owner@example.invalid')", [adminId]);
    creatorId = (await db.one<{ id: string }>("insert into creators (name, platform, handle, code, status) values ('Synthetic','instagram','@syn','ysyn','agreed') returning id")).id;
    orderId = (await db.one<{ id: string }>("insert into orders (email, total_pence, payment_status) values ('x@example.invalid', 6000, 'paid') returning id")).id;
  }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("seeds the settings row with expected (not confirmed) Ramadan dates and gifting landing OFF", async () => {
    const s = await db.one<{ dates_confirmed: boolean; gifting_landing_enabled: boolean; ramadan_start: string }>("select dates_confirmed, gifting_landing_enabled, ramadan_start::text from acquisition_settings");
    expect(s.dates_confirmed).toBe(false); expect(s.gifting_landing_enabled).toBe(false); expect(s.ramadan_start).toBe("2027-02-08");
    expect((await db.one<{ monthly_cap_pence: number | null }>("select monthly_cap_pence from gifting_budget")).monthly_cap_pence).toBeNull();
  });

  describe("content calendar rules", () => {
    it("cannot be approved without an approver, scheduled without proof, or confirmed without a platform id", async () => {
      const id = await newItem();
      expect(await fails("update content_items set stage='approved' where id=$1", [id])).toMatch(/ci_approved_needs_approval/);
      await db.q("update content_items set stage='approved', approved_at=now(), approved_by='founder' where id=$1", [id]);
      expect(await fails("update content_items set stage='scheduled' where id=$1", [id])).toMatch(/ci_published_needs_proof/);
      expect(await fails("update content_items set publish_state='platform_confirmed' where id=$1", [id])).toMatch(/ci_confirmed_needs_ref/);
      await db.q("update content_items set stage='published', publish_state='manually_posted', published_on=current_date where id=$1", [id]);
    });
    it("needs the founder's religious approval and a source before religious content is approved", async () => {
      const id = await newItem("religious=true");
      expect(await fails("update content_items set stage='approved', approved_at=now(), approved_by='f' where id=$1", [id])).toMatch(/ci_religious_needs_founder/);
      await db.q(`update content_items set religious_sources='[{"reference":"x","url":"https://example.com"}]', religious_approved_at=now(), stage='approved', approved_at=now(), approved_by='f' where id=$1`, [id]);
    });
    it("keeps a version snapshot and a stage event on every change, written by the database", async () => {
      const id = await newItem();
      await db.q("update content_items set caption='first', updated_by='founder' where id=$1", [id]);
      await db.q("update content_items set stage='draft', updated_by='founder' where id=$1", [id]);
      const v = await db.q<{ version: number; changed: string[] }>("select version, changed from content_item_versions where item_id=$1 order by version", [id]);
      expect(v.map((x) => x.version)).toEqual([1, 2]); expect(v[0].changed).toContain("caption");
      expect((await db.q<{ to_stage: string }>("select to_stage from content_approval_events where item_id=$1", [id])).map((e) => e.to_stage)).toEqual(["draft"]);
      expect((await db.one<{ version: number }>("select version from content_items where id=$1", [id])).version).toBe(3);
    });
    it("withdraws approval when an approved item's content is edited, and logs why", async () => {
      const id = await newItem();
      await db.q("update content_items set stage='approved', approved_at=now(), approved_by='founder' where id=$1", [id]);
      await db.q("update content_items set caption='changed after approval' where id=$1", [id]);
      const r = await db.one<{ stage: string; approved_at: string | null }>("select stage, approved_at from content_items where id=$1", [id]);
      expect(r.stage).toBe("ready_for_review"); expect(r.approved_at).toBeNull();
      expect((await db.one<{ note: string }>("select note from content_approval_events where item_id=$1 and to_stage='ready_for_review'", [id])).note).toMatch(/withdrawn/);
    });
    it("the history is append-only", async () => {
      const id = await newItem(); await db.q("update content_items set caption='x' where id=$1", [id]);
      expect(await fails("update content_item_versions set by_user='me' where item_id=$1", [id])).toMatch(/append-only/);
      expect(await fails("delete from content_item_versions where item_id=$1", [id])).toMatch(/append-only/);
      await db.q("update content_items set stage='draft' where id=$1", [id]);
      expect(await fails("update content_approval_events set note='tamper' where item_id=$1", [id])).toMatch(/append-only/);
    });
    it("honest metrics: every figure is labelled platform, site or estimate, and only one per day", async () => {
      const id = await newItem();
      await db.q("insert into content_metrics (item_id, platform, source, collected_on, metrics) values ($1,'instagram','platform','2026-12-10','{\"views\":10}')", [id]);
      expect(await fails("insert into content_metrics (item_id, platform, source, collected_on, metrics) values ($1,'instagram','platform','2026-12-10','{}')", [id])).toMatch(/duplicate|unique/);
      expect(await fails("insert into content_metrics (item_id, platform, source, collected_on, metrics) values ($1,'instagram','guess','2026-12-10','{}')", [id])).toMatch(/check/);
    });
  });

  describe("creator CRM", () => {
    it("dedupes prospects and refuses non-https profile links", async () => {
      await db.q("update creators set dedupe_key='instagram:syn' where id=$1", [creatorId]);
      expect(await fails("insert into creators (name, platform, code, dedupe_key) values ('Dup','instagram','ydup','instagram:syn')")).toMatch(/creators_dedupe_key|duplicate/);
      expect(await fails("update creators set profile_url='http://insecure.example' where id=$1", [creatorId])).toMatch(/check/);
    });
    it("content permissions default to none and need a written agreement to be granted", async () => {
      const r = await db.one<{ can_repost: boolean; can_ads: boolean }>("insert into creator_rights (creator_id) values ($1) returning can_repost, can_ads", [creatorId]);
      expect(r.can_repost).toBe(false); expect(r.can_ads).toBe(false);
      expect(await fails("insert into creator_rights (creator_id, can_ads) values ($1, true)", [creatorId])).toMatch(/rights_need_agreement/);
      await db.q("insert into creator_rights (creator_id, can_repost, agreement_ref, granted_on) values ($1, true, 'DM screenshot 2026-12-10', current_date)", [creatorId]);
    });
  });

  describe("affiliates", () => {
    let termsId: string;
    it("terms need an approver; only one approved set of terms per creator", async () => {
      expect(await fails("insert into affiliate_terms (creator_id, commission_bps, status) values ($1, 1000, 'approved')", [creatorId])).toMatch(/terms_approved_has_approver/);
      expect(await fails("insert into affiliate_terms (creator_id, commission_bps) values ($1, 6000)", [creatorId])).toMatch(/check/);
      termsId = (await db.one<{ id: string }>("insert into affiliate_terms (creator_id, commission_bps, status, approved_by, approved_at) values ($1, 1000, 'approved', 'founder', now()) returning id", [creatorId])).id;
      expect(await fails("insert into affiliate_terms (creator_id, commission_bps, status, approved_by, approved_at) values ($1, 500, 'approved', 'founder', now())", [creatorId])).toMatch(/affiliate_terms_one_live/);
    });
    it("one commission per order: a duplicate is impossible", async () => {
      await db.q("insert into commission_entries (creator_id, terms_id, order_id, rate_bps, base_pence, commission_pence) values ($1,$2,$3,1000,5500,550)", [creatorId, termsId, orderId]);
      expect(await fails("insert into commission_entries (creator_id, terms_id, order_id, rate_bps, base_pence, commission_pence) values ($1,$2,$3,1000,5500,550)", [creatorId, termsId, orderId])).toMatch(/duplicate|unique/);
    });
    it("a commission can never be marked paid unless it was approved, and a flagged one needs an approver", async () => {
      expect(await fails("update commission_entries set status='paid', paid_on=current_date where order_id=$1", [orderId])).toMatch(/commission_paid_needs_approval/);
      expect(await fails("update commission_entries set status='approved', flags='{self_referral}' where order_id=$1", [orderId])).toMatch(/commission_flagged_not_auto/);
      await db.q("update commission_entries set status='approved', approved_by='founder', approved_at=now() where order_id=$1", [orderId]);
      await db.q("update commission_entries set status='paid', paid_pence=550, paid_on=current_date, paid_ref='bank transfer test' where order_id=$1", [orderId]);
    });
    it("an order that has a commission cannot be deleted out from under it", async () => {
      expect(await fails("delete from orders where id=$1", [orderId])).toMatch(/foreign key|violates/i);
    });
  });

  describe("gifting", () => {
    it("a gift can never be conditional, and approval needs an approver", async () => {
      expect(await fails("insert into gift_proposals (creator_id, items, reason, unconditional) values ($1,'[{\"handle\":\"a\"}]','Teaches children', false)", [creatorId])).toMatch(/check/);
      expect(await fails("insert into gift_proposals (creator_id, items, reason, status) values ($1,'[{\"handle\":\"a\"}]','Teaches children','approved')", [creatorId])).toMatch(/gift_approved_has_approver/);
      expect(await fails("insert into gift_proposals (creator_id, items, reason) values ($1,'[]','Teaches children')", [creatorId])).toMatch(/check/);
      await db.q("insert into gift_proposals (creator_id, items, reason) values ($1,'[{\"handle\":\"a\"}]','Teaches children')", [creatorId]);
    });
    it("reuses the existing private invitations for the future gifting page (kind, intro, proposal) without activating it", async () => {
      const p = (await db.one<{ id: string }>("select id from gift_proposals limit 1")).id;
      const i = await db.one<{ kind: string; status: string }>("insert into gift_invites (token_hash, recipient_label, allowed_handles, kind, intro_note, proposal_id) values ('h'||gen_random_uuid()::text,'Synthetic',array['a'],'wholesale','Intro',$1) returning kind, status", [p]);
      expect(i.kind).toBe("wholesale"); expect(i.status).toBe("issued");
      expect(await fails("insert into gift_invites (token_hash, recipient_label, kind) values ('h2','x','bogus')")).toMatch(/check/);
    });
  });

  it("every new table is admin-only: anonymous and signed-in customers see and change nothing", async () => {
    const tables = ["acquisition_settings", "content_items", "content_item_versions", "content_approval_events", "content_metrics", "social_connections", "creator_contacts", "creator_rights", "affiliate_terms", "commission_entries", "gifting_budget", "gift_proposals"];
    for (const t of tables) {
      const anon = await as("anon", null, `select * from ${t}`); expect(anon.error ? true : anon.rows.length === 0, `anon read ${t}`).toBe(true);
      const cust = await as("authenticated", userId, `select * from ${t}`); expect(cust.error ? true : cust.rows.length === 0, `customer read ${t}`).toBe(true);
      const w = await as("authenticated", userId, `with d as (delete from ${t} returning 1) select count(*)::int n from d`); expect(w.error ? 0 : (w.rows[0] as { n: number }).n, `customer delete ${t}`).toBe(0);
    }
    const adm = await as("authenticated", adminId, "select count(*)::int n from acquisition_settings"); expect((adm.rows[0] as { n: number }).n).toBe(1);
    expect((await as("anon", null, "select profile_url, business_contact, outreach_draft from creators")).error).toBeTruthy();   // new creator columns inherit the existing admin-only policy
  });

  it("re-running the migration changes nothing (safe to run twice)", async () => {
    const { readFileSync } = await import("node:fs");
    const before = (await db.one<{ n: number }>("select count(*)::int n from content_items")).n;
    await db.pool.query(readFileSync("supabase/migrations/022_acquisition_engine.sql", "utf8"));
    expect((await db.one<{ n: number }>("select count(*)::int n from content_items")).n).toBe(before);
    expect((await db.one<{ n: number }>("select count(*)::int n from acquisition_settings")).n).toBe(1);
  });
  it("the rollback script removes only what 021 and 022 added, and the migrations can then be applied again", async () => {
    const { readFileSync } = await import("node:fs");
    const productsBefore = (await db.one<{ n: number }>("select count(*)::int n from products")).n;
    await db.pool.query(readFileSync("supabase/rollback/021_022_rollback.sql", "utf8"));
    const gone = await db.one<{ n: number }>("select count(*)::int n from information_schema.tables where table_schema='public' and table_name in ('content_items','commission_entries','gift_proposals','acquisition_settings')");
    expect(gone.n).toBe(0);
    const cols = await db.one<{ n: number }>("select count(*)::int n from information_schema.columns where table_name='creators' and column_name in ('stage','evidence','dedupe_key')");
    expect(cols.n).toBe(0);
    expect((await db.one<{ n: number }>("select count(*)::int n from products")).n).toBe(productsBefore);
    expect((await db.one<{ n: number }>("select count(*)::int n from creators")).n).toBeGreaterThanOrEqual(0);   // the original creators table survives
    await db.pool.query(readFileSync("supabase/migrations/021_gift_invite_creator_link.sql", "utf8"));
    await db.pool.query(readFileSync("supabase/migrations/022_acquisition_engine.sql", "utf8"));
    expect((await db.one<{ n: number }>("select count(*)::int n from acquisition_settings")).n).toBe(1);
  });
});
