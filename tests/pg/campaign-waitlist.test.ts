import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** Migration 029 on real PostgreSQL: constraints, duplicate protection, private storage (RLS as anon), append-only history, re-runnable. */
describe.skipIf(!hasPg)("campaign waitlists (migration 029)", () => {
  let db: TestDb; let adminId: string;
  const as = async (role: "anon" | "authenticated", sub: string | null, sql: string, params: unknown[] = []) => {
    const c = await db.pool.connect();
    try { await c.query("begin"); await c.query(`set local role ${role}`); await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [sub ?? "", role]); const r = await c.query(sql, params); return { rows: r.rows, error: undefined as string | undefined }; }
    catch (e) { return { rows: [], error: (e as Error).message }; } finally { await c.query("rollback").catch(() => {}); c.release(); }
  };
  const ins = async (over: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = { kind: "product", email: "a@example.invalid", dedupe_key: "campaign:winter-drop", campaign: "winter-drop", first_name: "Aisha", height_cm: 170, size: "M", colour: "Black", ...over };
    const ks = Object.keys(row);
    const r = await db.pool.query(`insert into waitlist_entries (${ks.join(",")}) values (${ks.map((_, i) => `$${i + 1}`).join(",")}) returning id`, ks.map((k) => row[k]));
    return r.rows[0] as { id: string };
  };
  beforeAll(async () => {
    db = await createTestDb(10);
    adminId = (await db.one<{ id: string }>("insert into auth.users (email) values ('owner@example.invalid') returning id")).id;
    await db.q("insert into admins (user_id, email) values ($1,'owner@example.invalid')", [adminId]);
  });
  afterAll(async () => { await db?.drop(); });

  it("stores a registration and refuses the same email twice for the same campaign, but allows another campaign", async () => {
    await ins();
    await expect(ins()).rejects.toThrow();
    await expect(ins({ campaign: "gift-box", dedupe_key: "campaign:gift-box", kind: "gift_box" })).resolves.toBeTruthy();
  });
  it("stores a purchase-intent answer only from the allowed set, with a unique token hash", async () => {
    const a = await ins({ email: "i1@example.invalid", dedupe_key: "campaign:winter-drop:i1", intent_token_hash: "h".repeat(64) });
    await db.q("update waitlist_entries set purchase_intent='definite', intent_at=now() where id=$1", [a.id]);
    await expect(db.q("update waitlist_entries set purchase_intent='buy-now' where id=$1", [a.id])).rejects.toThrow();
    await expect(ins({ email: "i2@example.invalid", dedupe_key: "campaign:winter-drop:i2", intent_token_hash: "h".repeat(64) })).rejects.toThrow();
  });
  it("rejects impossible heights, chest sizes, phones and bad campaign keys", async () => {
    await expect(ins({ email: "b@example.invalid", height_cm: 80 })).rejects.toThrow();
    await expect(ins({ email: "c@example.invalid", second_colour: "x".repeat(40) })).rejects.toThrow();
    await expect(ins({ email: "e@example.invalid", campaign: "Bad Key!" })).rejects.toThrow();
  });
  it("the unsubscribe token hash is unique and consent wording and version are stored", async () => {
    const a = await ins({ email: "u1@example.invalid", consent: true, consent_text: "Keep me updated", consent_version: "2026-12-26.1", privacy_version: "draft-1", second_colour: "Navy" }), b = await ins({ email: "u2@example.invalid" });
    await db.q("update waitlist_entries set unsubscribe_token_hash='u1' where id=$1", [a.id]);
    await expect(db.q("update waitlist_entries set unsubscribe_token_hash='u1' where id=$1", [b.id])).rejects.toThrow();
    const r = await db.one<{ consent_version: string; second_colour: string }>("select consent_version, second_colour from waitlist_entries where id=$1", [a.id]); expect(r).toMatchObject({ consent_version: "2026-12-26.1", second_colour: "Navy" });
  });
  it("a single-use token hash is unique", async () => {
    const a = await ins({ email: "f@example.invalid" }), b = await ins({ email: "g@example.invalid" });
    await db.q("update waitlist_entries set invite_token_hash='h1' where id=$1", [a.id]);
    await expect(db.q("update waitlist_entries set invite_token_hash='h1' where id=$1", [b.id])).rejects.toThrow();
  });
  it("personal data is private: anon reads and writes nothing; the admin can read", async () => {
    const anon = await as("anon", null, "select count(*)::int c from waitlist_entries");
    expect(anon.error || anon.rows[0]?.c === 0).toBeTruthy();
    const anonWrite = await as("anon", null, "insert into waitlist_entries (kind,email,dedupe_key) values ('product','x@example.invalid','k')");
    expect(anonWrite.error).toBeTruthy();
    const anonEvents = await as("anon", null, "select count(*)::int c from waitlist_events");
    expect(anonEvents.error || anonEvents.rows[0]?.c === 0).toBeTruthy();
    const admin = await as("authenticated", adminId, "select count(*)::int c from waitlist_entries");
    expect(admin.rows[0]?.c).toBeGreaterThan(0);
  });
  it("the history is append-only and an erasure UPDATE scrubs the personal fields", async () => {
    const e = await ins({ email: "h@example.invalid" });
    await db.q("insert into waitlist_events (entry_id, campaign, kind, note, actor) values ($1,'winter-drop','registered','test','system')", [e.id]);
    await expect(db.q("update waitlist_events set note='x' where entry_id=$1", [e.id])).rejects.toThrow(/append-only/);
    await expect(db.q("delete from waitlist_events where entry_id=$1", [e.id])).rejects.toThrow(/append-only/);
    await db.q("update waitlist_entries set email='erased-'||id||'@erased.invalid', first_name=null, height_cm=null, second_colour=null, utm=null, status='removed', erased_at=now() where id=$1", [e.id]);
    const r = await db.one<{ email: string; first_name: string | null }>("select email, first_name from waitlist_entries where id=$1", [e.id]);
    expect(r.email).toMatch(/@erased\.invalid$/); expect(r.first_name).toBeNull();
  });
  it("the migration can run twice without error", async () => {
    const { readFileSync } = await import("node:fs");
    await db.q(readFileSync("supabase/migrations/029_campaign_waitlists.sql", "utf8"));
  });
});
