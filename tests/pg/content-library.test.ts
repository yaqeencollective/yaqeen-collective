import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { loadContentLibrary } from "../../src/lib/agents/workflows";

/** Migration 019 on real PostgreSQL: row-level security as the real roles, the table's own rights rules, and what the agent loader returns. */
describe.skipIf(!hasPg)("content library (PostgreSQL)", () => {
  let db: TestDb; let userId: string;
  const ins = (o: Record<string, unknown> = {}) => {
    const r = { kind: "vertical_video", title: "Thobe walk", storage_path: `vertical_video/${Math.random().toString(36).slice(2)}.mp4`, rights: "own", status: "approved", width: 1080, height: 1920, ...o };
    const keys = Object.keys(r);
    return db.q(`insert into content_assets (${keys.join(",")}) values (${keys.map((_, i) => `$${i + 1}`).join(",")})`, Object.values(r));
  };
  async function as<T = Record<string, unknown>>(role: "anon" | "authenticated", sub: string | null, sql: string): Promise<{ rows: T[]; error?: string }> {
    const c = await db.pool.connect();
    try {
      await c.query("begin"); await c.query(`set local role ${role}`);
      await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)", [sub ?? "", role]);
      return { rows: (await c.query(sql)).rows as T[] };
    } catch (e) { return { rows: [], error: (e as Error).message }; } finally { await c.query("rollback").catch(() => {}); c.release(); }
  }

  beforeAll(async () => {
    db = await createTestDb(5);
    const adminId = (await db.one<{ id: string }>("insert into auth.users (email) values ('owner@example.invalid') returning id")).id;
    userId = (await db.one<{ id: string }>("insert into auth.users (email) values ('customer@example.invalid') returning id")).id;
    await db.q("insert into admins (user_id, email) values ($1,'owner@example.invalid')", [adminId]);
    await ins();
  }, 120_000);
  afterAll(async () => { await db?.drop(); });

  it("the private bucket exists with a 50 MB cap and only media types", async () => {
    const b = await db.one<{ public: boolean; file_size_limit: string; allowed_mime_types: string[] }>("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'content-library'");
    expect(b.public).toBe(false); expect(Number(b.file_size_limit)).toBe(52428800);
    expect(b.allowed_mime_types).toEqual(expect.arrayContaining(["video/mp4", "image/webp"]));
    expect(b.allowed_mime_types.some((m) => /html|script|zip|octet/.test(m))).toBe(false);
  });
  it("the public and signed-in customers cannot read or write the library", async () => {
    for (const [role, sub] of [["anon", null], ["authenticated", userId]] as const) {
      const r = await as(role, sub, "select * from content_assets");
      expect(r.error ? true : r.rows.length === 0, `${role} read`).toBe(true);
      const w = await as(role, sub, "insert into content_assets (kind,title,storage_path) values ('product_photo','x2','a/b/c.jpg')");
      expect(w.error, `${role} write`).toBeTruthy();
    }
  });
  it("is guarded by the same admin allow-list as the rest of the dashboard", async () => {
    const p = await db.one<{ n: number }>("select count(*)::int n from pg_policies where tablename = 'content_assets' and policyname = 'content_assets_admin_all' and qual ilike '%is_admin%'");
    expect(p.n).toBe(1);
    const s = await db.one<{ n: number }>("select count(*)::int n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'content_library_admin_all' and qual ilike '%content-library%'");
    expect(s.n).toBe(1);
  });
  it("the table refuses approval without a rights decision, and creator content without permission", async () => {
    await expect(ins({ rights: "unreviewed", status: "approved" })).rejects.toThrow(/rights_before_approval/);
    await expect(ins({ kind: "creator_content", rights: "licensed", status: "approved", creator_handle: "@m" })).rejects.toThrow(/creator_permission/);
    await expect(ins({ kind: "creator_content", rights: "creator_permission", status: "approved", creator_handle: null })).rejects.toThrow(/creator_permission/);
    await expect(ins({ kind: "creator_content", rights: "creator_permission", status: "approved", creator_handle: "@m" })).resolves.toBeTruthy();
  });
  it("refuses unknown kinds, oversize files, bad types and duplicate paths", async () => {
    await expect(ins({ kind: "exe" })).rejects.toThrow();
    await expect(ins({ bytes: 52428801 })).rejects.toThrow();
    await expect(ins({ mime: "text/html" })).rejects.toThrow();
    await ins({ storage_path: "vertical_video/dup.mp4" });
    await expect(ins({ storage_path: "vertical_video/dup.mp4" })).rejects.toThrow();
  });
  it("the agent loader returns only approved, cleared assets and no storage details", async () => {
    await ins({ title: "Pending one", status: "pending" }); await ins({ title: "Retired one", status: "retired" }); await ins({ title: "Rejected one", status: "rejected" });
    await ins({ title: "Unreviewed", status: "pending", rights: "unreviewed" });
    const lib = await loadContentLibrary(pgAdapter(db));
    const titles = lib.map((a) => a.title);
    expect(titles).toContain("Thobe walk");
    for (const t of ["Pending one", "Retired one", "Rejected one", "Unreviewed"]) expect(titles).not.toContain(t);
    expect(JSON.stringify(lib)).not.toMatch(/storage|\.mp4|http/);
    expect(lib.every((a) => a.orientation === "vertical")).toBe(true);
  });
});
