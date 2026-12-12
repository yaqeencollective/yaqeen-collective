import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, hasPg, type TestDb } from "./helpers";
import { pgAdapter } from "./pgdb";
import { runCreatorDiscovery } from "../../src/lib/agents/creator-discovery";
import { enqueue } from "../../src/lib/agents/queue";
import type { ProviderCall } from "../../src/lib/ai/generate";

const ENV = { ANTHROPIC_API_KEY: "sk-ant-test-key-not-real-000000000" };
const SEED = "https://example.com/list"; const PROF = "https://aisha.example/";
const pages: Record<string, string> = {
  "https://example.com/robots.txt": "User-agent: *\nAllow: /",
  "https://aisha.example/robots.txt": "",
  [SEED]: '<html><body><p>Sister Aisha teaches Quran to children in Leeds.</p><a href="https://aisha.example/">Aisha</a><a href="https://www.instagram.com/hidden">Insta</a></body></html>',
  [PROF]: "<html><body><p>Aisha Khan, qari and teacher. Booking: hello@aisha.example</p></body></html>",
};
const pageFetch = (async (u: string | URL | Request) => { const b = pages[String(u)]; return b === undefined ? new Response("", { status: 404 }) : new Response(b, { status: 200, headers: { "content-type": "text/html" } }); }) as typeof fetch;
const cand = { name: "Aisha Khan", profile_url: PROF, seed_url: SEED, quote: "Sister Aisha teaches Quran to children in Leeds." };
const prospect = (o: object = {}) => ({ name: "Aisha Khan", kind: "quran_teacher", platform: "other", handle: "", profile_url: PROF, business_contact: "hello@aisha.example", contact_channel: "email", proposed_collaboration: "A short educational feature on everyday essentials.", suggested_product: "", opportunity: "Teaches Quran to families who may value modest everyday clothing.", reason: "A public teacher whose pages describe family classes.",
  evidence: [{ url: SEED, note: "Listed as a teacher", quote: cand.quote }, { url: PROF, note: "Her own page with a booking contact", quote: "Booking: hello@aisha.example" }], ...o });
const provider = (stage2: unknown, log: string[] = []): ProviderCall => async (r) => { log.push(r.user.slice(0, 20)); const text = /write a prospect record/i.test(r.user) ? JSON.stringify({ prospects: stage2 }) : JSON.stringify({ candidates: [cand] }); return { ok: true, text, inputTokens: 3000, outputTokens: 900 }; };

describe.skipIf(!hasPg)("Creator Discovery Agent (PostgreSQL, mocked provider and mocked public pages)", () => {
  let db: TestDb; let adb: ReturnType<typeof pgAdapter>;
  beforeAll(async () => { db = await createTestDb(10); adb = pgAdapter(db); }, 120_000);
  afterAll(async () => { await db?.drop(); });
  const ready = async () => {
    await db.q("delete from creators; delete from ai_usage; delete from ai_approvals; delete from ai_runs; delete from ai_jobs;");
    await db.q("update ai_budget set monthly_cap_pence=500, daily_cap_pence=100, emergency_pause=false");
    await db.q("update ai_agents set status='active', emergency_stopped=false, allowed_models=array['claude-haiku-5-5'], monthly_cap_pence=300, daily_cap_pence=50, max_cost_per_run_pence=20 where key='creators'");
  };
  const job = async (seeds: string[] = [SEED]) => ({ id: (await enqueue(adb, { agentKey: "creators", workflow: "creator_shortlist", idempotencyKey: `d-${Math.random()}`, kind: "manual" })).id!, payload: { seeds } });

  it("reads the pages, saves a backed prospect as Discovered with two sources, makes two model calls, contacts nobody and dedupes on a rerun", async () => {
    await ready(); const log: string[] = [];
    const r = await runCreatorDiscovery(adb, await job(), { env: ENV, provider: provider([prospect()], log), pageFetch });
    expect(r.saved).toBe(1); expect(log).toHaveLength(2);
    const c = await db.one<{ stage: string; status: string; relationship: string; business_contact: string; evidence: { url: string; note: string }[]; unavailable: string[]; outreach_draft: unknown; dedupe_key: string }>("select stage,status,relationship,business_contact,evidence,unavailable,outreach_draft,dedupe_key from creators");
    expect(c).toMatchObject({ stage: "discovered", status: "prospect", relationship: "cold", business_contact: "hello@aisha.example", outreach_draft: null });
    expect(c.evidence).toHaveLength(2); expect(c.evidence[0].note).toContain("Sister Aisha teaches Quran"); expect(c.unavailable).toContain("follower_count");
    expect((await db.q("select 1 from creator_contacts")).length).toBe(0);                    // nothing was sent or logged as contact
    expect((await db.one<{ n: number }>("select coalesce(sum(cost_pence),0)::int n from ai_usage")).n).toBeLessThanOrEqual(20);
    const run = await db.one<{ status: string; output: { counts: { saved: number } } }>("select status, output from ai_runs where workflow='creator_shortlist'");
    expect(run.status).toBe("succeeded"); expect(run.output.counts.saved).toBe(1);
    // the same person is not saved again, and no second-stage model call is made when everything is already known
    const log2: string[] = [];
    const again = await runCreatorDiscovery(adb, await job(), { env: ENV, provider: provider([prospect()], log2), pageFetch });
    expect(again.saved).toBe(0); expect(log2).toHaveLength(1); expect((await db.q("select 1 from creators")).length).toBe(1);
  });
  it("drops an invented source, an invented quote and an invented contact, saving nothing", async () => {
    await ready();
    const bad = [prospect({ name: "Fake A", profile_url: "https://aisha.example/x", evidence: [{ url: SEED, note: "Listed on a page", quote: cand.quote }, { url: "https://made-up.example/", note: "Invented page here", quote: "Totally invented line here." }] }),
      prospect({ name: "Fake B", evidence: [{ url: SEED, note: "Listed on a page", quote: cand.quote }, { url: PROF, note: "Her page has a contact", quote: "She has a huge audience and loves thobes" }] }),
      prospect({ name: "Fake C", business_contact: "invented@aisha.example" })];
    const r = await runCreatorDiscovery(adb, await job(), { env: ENV, provider: provider(bad), pageFetch });
    expect(r.saved).toBe(0); expect((await db.q("select 1 from creators")).length).toBe(0);
    const run = await db.one<{ output: { dropped: string[] } }>("select output from ai_runs where workflow='creator_shortlist'");
    expect(run.output.dropped).toHaveLength(3);
  });
  it("does not read Instagram, reports a candidate whose own page cannot be read as needing a second source, and spends nothing on a refused page", async () => {
    await ready();
    const noProf = (async (u: string | URL | Request) => String(u) === PROF || String(u).endsWith("aisha.example/robots.txt") ? new Response("", { status: 500 }) : pageFetch(u)) as typeof fetch;
    const r = await runCreatorDiscovery(adb, await job(), { env: ENV, provider: provider([]), pageFetch: noProf });
    expect(r.saved).toBe(0);
    const run = await db.one<{ output: { needs_second_source: string[] } }>("select output from ai_runs where workflow='creator_shortlist'");
    expect(run.output.needs_second_source[0]).toMatch(/Aisha Khan/);
    await ready();
    await expect(runCreatorDiscovery(adb, await job(["https://www.instagram.com/x", "http://insecure.example/"]), { env: ENV, provider: provider([]), pageFetch })).rejects.toThrow(/at least one public https page/);
    expect((await db.one<{ n: number }>("select count(*)::int n from ai_usage")).n).toBe(0);
  });
  it("is blocked, not retried, while the agent is paused, and makes no model call", async () => {
    await ready(); await db.q("update ai_agents set status='paused' where key='creators'");
    const log: string[] = [];
    await expect(runCreatorDiscovery(adb, await job(), { env: ENV, provider: provider([prospect()], log), pageFetch })).rejects.toThrow();
    expect(log).toHaveLength(0); expect((await db.q("select 1 from creators")).length).toBe(0);
  });
});
