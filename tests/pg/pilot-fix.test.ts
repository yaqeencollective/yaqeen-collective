import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createTestDb, hasPg, type TestDb } from "./helpers";

/** The pilot data correction on real PostgreSQL: reproduces the live pilot rows as first inserted, then proves the fix and its rollback delete nothing and touch nothing else. */
describe.skipIf(!hasPg)("pilot verification data fix (PostgreSQL)", () => {
  let db: TestDb;
  beforeAll(async () => {
    db = await createTestDb(3);
    await db.q(`insert into crm_organisations (name, segment, domain, website, status, next_action) values
      ('Apex Forum','event','apex-forum.com',null,'identified','Open the event page and confirm sponsorship contact before any draft'),
      ('East London Mosque','masjid','eastlondonmosque.org.uk','https://www.eastlondonmosque.org.uk','identified','Open the news page, find the right contact for the huffaz graduation'),
      ('Al Falah Educational Centre','academy','akacademy.org','https://akacademy.org','identified','Open the convocation page and confirm date and contact'),
      ('Riwaya','retailer','riwaya.co.uk','https://riwaya.co.uk','identified','Check whether they take trade or stockist enquiries'),
      ('Ibadah London','nikah_wedding',null,null,'identified','Open the listing and find their own website and contact')`);
    await db.q(`insert into crm_evidence (organisation_id, fact, source_url, inferred) select id, 'Old search-result note. UNVERIFIED: page not opened.', 'https://example.org/x', true from crm_organisations`);
    await db.q(`insert into suppliers (name, country, website, product_fit, status) values
      ('Womanscarf.com', null, 'https://womanscarf.com', 'Shemagh and keffiyeh scarves. UNVERIFIED search-result note: stated MOQ about 10, negotiable, 4 to 6 weeks lead time. No quote held.', 'identified'),
      ('Moroccan caftan and djellaba maker (ma.bouchrafilalilahlou.com)', 'MA', 'https://ma.bouchrafilalilahlou.com', 'Djellabas and caftans, wholesale and custom. UNVERIFIED search-result note: 50 percent deposit then balance before dispatch. Wool weight and capacity unknown. No quote held.', 'identified'),
      ('Infinity Leather (Upperclass Fashions Ltd), via Faire', 'GB', 'https://www.faire.com', 'Men thobes listed wholesale on Faire. UNVERIFIED search-result note.', 'identified')`);
  }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const counts = async () => db.one<Record<string, string>>("select (select count(*) from crm_organisations)::text o, (select count(*) from crm_evidence)::text e, (select count(*) from suppliers)::text s, (select count(*) from products)::text p, (select count(*) from orders)::text ord, (select count(*) from reviews)::text r, (select count(*) from customers)::text c, (select count(*) from admins)::text a, (select count(*) from pg_policies where schemaname='public')::text pol");

  it("the SQL files contain no delete, drop or truncate", () => {
    for (const f of ["2026-12-19_pilot_verification.sql", "2026-12-19_pilot_verification_rollback.sql"]) expect(readFileSync(`supabase/data-fixes/${f}`, "utf8").split("\n").filter((l) => !l.trim().startsWith("--")).join("\n")).not.toMatch(/\b(delete|drop|truncate)\b/i);
  });
  it("applying it keeps every existing row, adds verified evidence and a contact, and corrects only the pilot records", async () => {
    const before = await counts();
    await db.q(readFileSync("supabase/data-fixes/2026-12-19_pilot_verification.sql", "utf8"));
    const after = await counts();
    expect([after.o, after.s, after.p, after.ord, after.r, after.c, after.a, after.pol]).toEqual([before.o, before.s, before.p, before.ord, before.r, before.c, before.a, before.pol]);
    expect(Number(after.e)).toBe(Number(before.e) + 10);
    expect((await db.one<{ n: string }>("select count(*)::text n from crm_evidence where inferred = false and source_url ~ '^https?://' and signal is not null")).n).toBe("8");
    expect((await db.one<{ n: string; d: string | null }>("select name n, domain d from crm_organisations where name like 'Al Falah%'")).d).toBeNull();
    expect((await db.q("select email from crm_contacts")).map((r) => (r as { email: string }).email)).toEqual(["info@apex-forum.com"]);
    expect((await db.one<{ f: string }>("select product_fit f from suppliers where name like 'Maison%'")).f).toMatch(/not a wool manufacturer/);
    expect((await db.one<{ n: string }>("select count(*)::text n from supplier_quotes")).n).toBe("0");
  });
  it("applying it twice adds nothing more (idempotent)", async () => {
    const a = await counts(); await db.q(readFileSync("supabase/data-fixes/2026-12-19_pilot_verification.sql", "utf8")); const b = await counts(); expect(b).toEqual(a);
    expect((await db.one<{ n: string }>("select count(*)::text n from crm_contacts")).n).toBe("1");
  });
  it("the rollback restores the original text, neutralises the additions and deletes nothing", async () => {
    const before = await counts(); await db.q(readFileSync("supabase/data-fixes/2026-12-19_pilot_verification_rollback.sql", "utf8")); const after = await counts();
    expect(after).toEqual(before);
    expect((await db.one<{ n: string }>("select count(*)::text n from crm_evidence where inferred = false")).n).toBe("0");
    expect((await db.one<{ s: string }>("select address_status s from crm_contacts")).s).toBe("invalid");
    expect((await db.one<{ d: string }>("select domain d from crm_organisations where name = 'Al Falah Educational Centre'")).d).toBe("akacademy.org");
    expect((await db.one<{ f: string }>("select product_fit f from suppliers where name like 'Moroccan%'")).f).toMatch(/50 percent deposit/);
  });
});
