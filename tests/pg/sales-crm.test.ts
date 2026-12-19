import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 024 (sales and procurement CRM) on real PostgreSQL, synthetic rows only, throwaway database. */
describe.skipIf(!hasPg)("sales and procurement CRM (migration 024, PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => { db = await createTestDb(3); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const T = ["crm_organisations", "crm_contacts", "crm_evidence", "crm_opportunities", "crm_communications", "crm_suppressions", "crm_drafts", "suppliers", "supplier_quotes", "crm_campaigns"];

  it("creates every table with row level security on", async () => {
    const r = await db.q<{ relname: string; relrowsecurity: boolean }>("select relname, relrowsecurity from pg_class where relname = any($1)", [T]);
    expect(r).toHaveLength(T.length); expect(r.every((x) => x.relrowsecurity)).toBe(true);
  });
  it("enforces evidence with a source link, unique domains and addresses, and quote sanity", async () => {
    const o = await db.one<{ id: string }>("insert into crm_organisations (name, segment, domain) values ('Acme Masjid','masjid','acme.org') returning id");
    await expect(db.q("insert into crm_organisations (name, segment, domain) values ('Dup','masjid','acme.org')")).rejects.toThrow();
    await expect(db.q("insert into crm_evidence (organisation_id, fact, source_url) values ($1,'runs a class','not-a-url')", [o.id])).rejects.toThrow();
    await db.q("insert into crm_evidence (organisation_id, fact, source_url) values ($1,'runs a class','https://acme.org/p')", [o.id]);
    await db.q("insert into crm_contacts (organisation_id, email) values ($1,'imam@acme.org')", [o.id]);
    await expect(db.q("insert into crm_contacts (organisation_id, email) values ($1,'imam@acme.org')", [o.id])).rejects.toThrow();
    const s = await db.one<{ id: string }>("insert into suppliers (name) values ('Supplier A') returning id");
    await expect(db.q("insert into supplier_quotes (supplier_id, currency, unit_price_minor, moq, fx_to_gbp, quote_source) values ($1,'USD',500,0,0.8,'email')", [s.id])).rejects.toThrow();
    await expect(db.q("insert into supplier_quotes (supplier_id, currency, unit_price_minor, moq, fx_to_gbp, quote_source) values ($1,'USD',500,100,0.8,'')", [s.id])).rejects.toThrow();
    await db.q("insert into supplier_quotes (supplier_id, currency, unit_price_minor, moq, fx_to_gbp, quote_source) values ($1,'USD',500,100,0.8,'email 2027-01-02')", [s.id]);
  });
  it("is admin-only: anon cannot read", async () => {
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query("set local role anon"); const e = await c.query("select count(*) from crm_organisations").then(() => "", (x: Error) => x.message); expect(e).toMatch(/permission denied/i); } finally { await c.query("rollback"); c.release(); }
  });
  it("025 adds the evidence signal column, enforces its values, and rolls back cleanly", async () => {
    const o = await db.one<{ id: string }>("select id from crm_organisations limit 1");
    await db.q("insert into crm_evidence (organisation_id, fact, source_url, signal) values ($1,'has an events page','https://acme.org/e','gifting_occasion')", [o.id]);
    await expect(db.q("insert into crm_evidence (organisation_id, fact, source_url, signal) values ($1,'x fact','https://acme.org/e','made_up')", [o.id])).rejects.toThrow();
    await db.q(readFileSync("supabase/rollback/025_rollback.sql", "utf8"));
    expect((await db.q("select 1 from information_schema.columns where table_name='crm_evidence' and column_name='signal'")).length).toBe(0);
    await db.q(readFileSync("supabase/migrations/025_crm_evidence_signal.sql", "utf8"));
    expect((await db.q("select 1 from information_schema.columns where table_name='crm_evidence' and column_name='signal'")).length).toBe(1);
  });
  it("026: links, leads and Gmail tables enforce their rules, are admin-only, and roll back cleanly", async () => {
    const o = await db.one<{ id: string }>("select id from crm_organisations limit 1");
    const base = (extra: string) => db.q(`insert into crm_landing_links (token_hash, organisation_id, kind, headline, expires_at ${extra.split("|")[0]}) values (repeat('a', 64), $1, 'wholesale', 'A private quote for Acme', now() + interval '14 days' ${extra.split("|")[1] ?? ""})`, [o.id]);
    await expect(db.q("insert into crm_landing_links (token_hash, organisation_id, kind, headline, expires_at) values ('short', $1, 'wholesale', 'A private quote', now())", [o.id])).rejects.toThrow();
    await expect(base(", gift_handle|, 'al-sitr'")).rejects.toThrow(); // a gift without a quantity is refused
    await expect(base(", gift_max_qty|, 3")).rejects.toThrow(); // a quantity without an approved gift is refused
    await expect(base(", kind2|, 1")).rejects.toThrow();
    const l = await db.one<{ id: string }>("insert into crm_landing_links (token_hash, organisation_id, kind, headline, expires_at, gift_handle, gift_max_qty) values (repeat('b', 64), $1, 'creator_gift', 'A piece for you to try', now() + interval '7 days', 'al-sitr', 1) returning id", [o.id]);
    await expect(db.q("insert into crm_landing_links (token_hash, organisation_id, kind, headline, expires_at) values (repeat('b', 64), $1, 'wholesale', 'Duplicate token', now())", [o.id])).rejects.toThrow();
    await db.q("insert into crm_leads (link_id, organisation_id, kind, quantity, contact_email) values ($1,$2,'quote_request',200,'a@b.org')", [l.id, o.id]);
    await expect(db.q("insert into crm_leads (link_id, organisation_id, kind, quantity) values ($1,$2,'quote_request',0)", [l.id, o.id])).rejects.toThrow();
    await expect(db.q("insert into crm_leads (link_id, organisation_id, kind, contact_email) values ($1,$2,'interest','Upper@Case.org')", [l.id, o.id])).rejects.toThrow();
    await expect(db.q("insert into integration_connections (provider, account_email, sealed_refresh_token, scopes) values ('outlook','x@y.z','s','{a}')")).rejects.toThrow();
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query("set local role anon"); const e = await c.query("select count(*) from crm_leads").then(() => "", (x: Error) => x.message); expect(e).toMatch(/permission denied/i); } finally { await c.query("rollback"); c.release(); }
    await db.q(readFileSync("supabase/rollback/026_rollback.sql", "utf8"));
    expect((await db.q("select relname from pg_class where relname in ('crm_leads','crm_landing_links','oauth_states','integration_connections') and relkind='r'")).length).toBe(0);
    expect((await db.q("select relname from pg_class where relname='crm_organisations' and relkind='r'")).length).toBe(1);
    await db.q(readFileSync("supabase/migrations/026_gmail_and_landing_links.sql", "utf8"));
  });
  it("027: engagement events are admin-only, bounded, and a second gift claim on one link is refused by the database", async () => {
    await db.q(readFileSync("supabase/migrations/027_link_engagement.sql", "utf8"));
    const o = await db.one<{ id: string }>("select id from crm_organisations limit 1");
    const l = await db.one<{ id: string }>("insert into crm_landing_links (token_hash, organisation_id, kind, headline, expires_at, gift_handle, gift_max_qty) values (repeat('d', 64), $1, 'creator_gift', 'A piece to try', now() + interval '7 days', 'al-sitr', 1) returning id", [o.id]);
    await db.q("insert into crm_link_events (link_id, event) values ($1,'view')", [l.id]);
    await expect(db.q("insert into crm_link_events (link_id, event) values ($1,'made_up')", [l.id])).rejects.toThrow();
    await db.q("insert into crm_leads (link_id, organisation_id, kind, contact_email) values ($1,$2,'gift_claim','a@b.org')", [l.id, o.id]);
    await expect(db.q("insert into crm_leads (link_id, organisation_id, kind, contact_email) values ($1,$2,'gift_claim','c@d.org')", [l.id, o.id])).rejects.toThrow(); // duplicate claim
    await db.q("insert into crm_leads (link_id, organisation_id, kind, contact_email) values ($1,$2,'interest','c@d.org')", [l.id, o.id]); // other enquiry kinds are unaffected
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query("set local role anon"); const e = await c.query("select count(*) from crm_link_events").then(() => "", (x: Error) => x.message); expect(e).toMatch(/permission denied/i); } finally { await c.query("rollback"); c.release(); }
    expect(readFileSync("supabase/migrations/027_link_engagement.sql", "utf8").split("\n").filter((x) => !x.trim().startsWith("--")).join("\n")).not.toMatch(/\bdelete\s+from\b|\btruncate\b|drop\s+(table|column)/i);
    await db.q(readFileSync("supabase/rollback/027_rollback.sql", "utf8"));
    expect((await db.q("select 1 from pg_class where relname='crm_link_events'")).length).toBe(0);
    await db.q("delete from crm_leads where link_id = $1", [l.id]); // test data only; the rollback itself keeps every lead
    await db.q(readFileSync("supabase/migrations/027_link_engagement.sql", "utf8"));
  });
  it("rollback drops only the 024 tables and re-applying works", async () => {
    await db.q(readFileSync("supabase/rollback/024_rollback.sql", "utf8"));
    expect((await db.q("select relname from pg_class where relname = any($1) and relkind='r'", [T])).length).toBe(0);
    expect((await db.q("select to_regclass('ai_approvals') r"))[0]).toBeTruthy();
    await db.q(readFileSync("supabase/migrations/024_sales_procurement_crm.sql", "utf8"));
    expect((await db.q("select relname from pg_class where relname = any($1) and relkind='r'", [T])).length).toBe(T.length);
  });
});
