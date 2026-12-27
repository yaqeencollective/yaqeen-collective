import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { runProspectDiscovery } from "../../src/lib/agents/prospect-discovery";
import { enqueue } from "../../src/lib/agents/queue";
import type { ProviderCall } from "../../src/lib/ai/generate";

const ENV = { ANTHROPIC_API_KEY: "sk-ant-test-key-not-real-000000000" };
const SEED = "https://directory.example/mosques"; const SITE = "https://masjid-noor.example/"; const ABOUT = "https://masjid-noor.example/contact";
const pages: Record<string, string> = {
  "https://directory.example/robots.txt": "User-agent: *\nAllow: /", "https://masjid-noor.example/robots.txt": "",
  [SEED]: `<html><body><p>Masjid Noor serves the community in Bradford with weekly classes.</p><a href="${SITE}">Masjid Noor</a></body></html>`,
  [SITE]: `<html><body><p>Masjid Noor, Bradford, United Kingdom. Weekly Quran classes for 200 children. We hold an annual Ramadan fundraiser and Eid gift drive.</p><a href="${ABOUT}">Contact</a></body></html>`,
  [ABOUT]: `<html><body><p>Get in touch with the office.</p><a href="mailto:office@masjid-noor.example">Email us</a><form><textarea name="m"></textarea></form></body></html>`,
};
const pageFetch = (async (u: string | URL | Request) => { const b = pages[String(u)]; return b === undefined ? new Response("", { status: 404 }) : new Response(b, { status: 200, headers: { "content-type": "text/html" } }); }) as typeof fetch;
const cand = { name: "Masjid Noor", profile_url: SITE, seed_url: SEED, quote: "Masjid Noor serves the community in Bradford with weekly classes." };
const dossier = (o: object = {}) => ({ name: "Masjid Noor", website: SITE, segment: "masjid", contact_email: "office@masjid-noor.example", contact_name: "", contact_page_url: ABOUT, opportunity: "Eid gift drive and Ramadan fundraiser could use gifts in kind or bulk.", suggested_products: "kufis and gift sets",
  facts: [{ signal: "uk_based", fact: "Masjid Noor is based in Bradford, United Kingdom", url: SITE, quote: "Masjid Noor, Bradford, United Kingdom." }, { signal: "contact_published", fact: "Office email is published", url: ABOUT, quote: "Published email addresses: office@masjid-noor.example" },
    { signal: "audience", fact: "Runs weekly Quran classes for children", url: SITE, quote: "Weekly Quran classes for 200 children." }, { signal: "gifting_occasion", fact: "Masjid Noor holds an annual Ramadan fundraiser and Eid gift drive", url: SITE, quote: "We hold an annual Ramadan fundraiser and Eid gift drive." }], ...o });
const provider = (orgs: unknown[], log: string[] = []): ProviderCall => async (r) => { log.push(r.user.slice(0, 20)); const text = /write a dossier/i.test(r.user) ? JSON.stringify({ organisations: orgs }) : JSON.stringify({ candidates: [cand] });
  return { ok: true, text, inputTokens: 3000, outputTokens: 900 }; };

describe.skipIf(!hasPg)("B2B prospect discovery (PostgreSQL, mocked provider and mocked public pages)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>;
  beforeAll(async () => { db = await createTestDb(10); adb = pgAdapter(db); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const ready = async () => {
    await db.q("delete from site_content where key in ('config.research_seeds','config.research_cursor'); delete from crm_drafts; delete from crm_evidence; delete from crm_contacts; delete from crm_organisations; delete from ai_usage; delete from ai_approvals; delete from ai_runs; delete from ai_jobs;");
    await db.q("update ai_budget set monthly_cap_pence=500, daily_cap_pence=100, emergency_pause=false");
    await db.q("update ai_agents set status='active', emergency_stopped=false, allowed_models=array['claude-haiku-5-5'], monthly_cap_pence=300, daily_cap_pence=50, max_cost_per_run_pence=20 where key='wholesale'");
  };
  const job = async (seeds: string[] = [SEED]) => ({ id: (await enqueue(adb, { agentKey: "wholesale", workflow: "prospect_list", idempotencyKey: `p-${Math.random()}`, kind: "manual" })).id!, payload: { seeds } });

  it("saves a verified organisation with evidence and its published contact, makes two model calls, sends nothing, and does not save it twice", async () => {
    await ready(); const log: string[] = [];
    const r = await runProspectDiscovery(adb, await job(), { env: ENV, provider: provider([dossier()], log), pageFetch });
    expect(r.saved).toBe(1); expect(log).toHaveLength(2);
    const o = await db.one<{ id: string; domain: string; status: string; segment: string; qualification_score: number }>("select id, domain, status, segment, qualification_score from crm_organisations");
    expect(o).toMatchObject({ domain: "masjid-noor.example", segment: "masjid" }); expect(o.qualification_score).toBeGreaterThan(0);
    expect((await db.q("select 1 from crm_evidence where organisation_id=$1", [o.id])).length).toBe(5);   // four quoted facts plus the verified official contact page
    expect((await db.one<{ fact: string }>("select fact from crm_evidence where fact like '%official contact page%'")).fact).toContain("enquiry form");
    expect(await db.one<{ email: string; address_status: string }>("select email, address_status from crm_contacts")).toMatchObject({ email: "office@masjid-noor.example", address_status: "verified" });
    expect(r.drafts).toBe(1); expect(await db.one<{ status: string; to_address: string }>("select status, to_address from crm_drafts")).toMatchObject({ status: "pending", to_address: "office@masjid-noor.example" });
    expect((await db.one<{ body: string }>("select body from crm_drafts")).body).toContain("I saw that Masjid Noor holds an annual Ramadan fundraiser");
    expect((await db.q("select 1 from crm_communications")).length).toBe(0);
    const run = await db.one<{ status: string }>("select status from ai_runs where workflow='prospect_list'"); expect(run.status).toBe("succeeded");
    const log2: string[] = []; const again = await runProspectDiscovery(adb, await job(), { env: ENV, provider: provider([dossier()], log2), pageFetch });
    expect(again.saved).toBe(0); expect(log2).toHaveLength(1); expect((await db.q("select 1 from crm_organisations")).length).toBe(1);
  });
  it("refuses an invented quote, an invented e-mail and a one-fact dossier", async () => {
    await ready();
    const bad = [dossier({ name: "Fake", website: SITE, facts: [{ signal: "uk_based", fact: "x is based in UK", url: SITE, quote: "Totally invented sentence about them" }, { signal: "audience", fact: "has an audience", url: SITE, quote: "Weekly Quran classes for 200 children." }] })];
    const r1 = await runProspectDiscovery(adb, await job(), { env: ENV, provider: provider(bad), pageFetch }); expect(r1.saved).toBe(0);
    await ready();
    const r2 = await runProspectDiscovery(adb, await job(), { env: ENV, provider: provider([dossier({ contact_email: "invented@masjid-noor.example" })]), pageFetch });
    expect(r2.saved).toBe(1); expect((await db.q("select 1 from crm_contacts")).length).toBe(0);   // the organisation is kept, the made-up address is not
  });
  it("with no pages supplied it rotates through the founder's saved list, three at a time, and remembers where it stopped", async () => {
    await ready();
    await db.q("insert into site_content (key, value) values ('config.research_seeds', $1::jsonb) on conflict (key) do update set value = excluded.value", [JSON.stringify({ b2b: [SEED, "https://x.example/a", "https://x.example/b", "https://x.example/c"] })]);
    await db.q("delete from site_content where key = 'config.research_cursor'");
    const r = await runProspectDiscovery(adb, { id: (await enqueue(adb, { agentKey: "wholesale", workflow: "prospect_list", idempotencyKey: "prospect-rotation-test", kind: "manual" })).id!, payload: {} }, { env: ENV, provider: provider([dossier()]), pageFetch });
    expect(r.saved).toBe(1);
    expect(await db.one<{ value: { b2b: number } }>("select value from site_content where key = 'config.research_cursor'")).toMatchObject({ value: { b2b: 3 } });
  });
  it("blocks with a clear reason when no research pages are saved", async () => {
    await ready();
    await expect(runProspectDiscovery(adb, { id: (await enqueue(adb, { agentKey: "wholesale", workflow: "prospect_list", idempotencyKey: "p-none", kind: "manual" })).id!, payload: {} }, { env: ENV, provider: provider([]), pageFetch })).rejects.toThrow(/No research pages/);
  });
});
