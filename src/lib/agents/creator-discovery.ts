import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import { BlockedError, type Job } from "./queue";
import { saveProspect } from "../acquisition/creator-store";
import { CANDIDATES_SCHEMA, DISCOVERY_SYSTEM, PROSPECTS_SCHEMA, checkFetchable, dedupeKey, fetchPublicPage, pageKey, verifyCandidates, verifyProspect, type Fetched } from "../acquisition/discovery";

/**
 * Creator Discovery Agent. The founder (or a schedule that carries the founder's saved pages) names public web pages to read. The code reads them politely,
 * the model suggests who looks fitting, and every suggestion is checked against the pages that were actually read before it is saved as a "Discovered"
 * prospect with its evidence. It never contacts anyone, never invents a contact and never stores an audience figure. At most two model calls per run.
 */
const MAX_SEEDS = 6; const MAX_PROFILES = 8;
const FAIL_BLOCKED = ["not_connected", "paused", "budget", "request_limit", "not_allowed", "unknown_agent", "bad_request", "truncated", "refused", "invalid_output"];
type Deps = GenerateDeps & { pageFetch?: typeof fetch; now?: Date };

export async function runCreatorDiscovery(db: AdminDb, job: Pick<Job, "id"> & Partial<Pick<Job, "payload">>, deps: Deps = {}): Promise<{ runId: string; saved: number; costPence: number }> {
  const today = (deps.now ?? new Date()).toISOString().slice(0, 10);
  const seeds = [...new Set(((job.payload?.seeds as unknown[]) ?? []).map(String))].filter((u) => checkFetchable(u).ok).slice(0, MAX_SEEDS);
  if (seeds.length === 0) throw new BlockedError("Give at least one public https page to read (a directory, a list, an about page). Pages on Instagram or TikTok are not read automatically.");
  const probe = await db.from("creators").select("dedupe_key,profile_url").limit(5000);
  if (probe.error) throw new BlockedError("The creator list is not in the database yet (database update 022 has not been applied).");
  const have = new Set<string>(); const haveUrl = new Set<string>();
  for (const r of (probe.data ?? []) as { dedupe_key: string | null; profile_url: string | null }[]) { if (r.dedupe_key) have.add(r.dedupe_key); if (r.profile_url) haveUrl.add(pageKey(r.profile_url)); }

  const { data: run } = await db.from("ai_runs").insert({ agent_key: "creators", trigger: "manual", workflow: "creator_shortlist", data_sources: ["public web pages named by the founder"], job_id: job.id }).select("id").single();
  if (!run) throw new Error("Could not start the run.");
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const notes = { pages_skipped: [] as string[], dropped: [] as string[], needs_second_source: [] as string[], duplicates: 0 };
  let cost = 0;

  const pages: Fetched = new Map();
  for (const s of seeds) { const r = await fetchPublicPage(s, deps.pageFetch); if (r.ok) pages.set(pageKey(r.page.url), r.page); else notes.pages_skipped.push(`${s.slice(0, 80)}: ${r.reason}`); }
  if (pages.size === 0) { await finish({ status: "failed", error: "No page could be read.", output: { ...notes, cost_pence: 0 } }); throw new BlockedError(`None of the pages could be read: ${notes.pages_skipped.join("; ").slice(0, 300)}`); }

  const call = async (workflow: "creator_shortlist", user: string, untrusted: { label: string; text: string }[], schema: typeof CANDIDATES_SCHEMA) => {
    const r = await generate(db, { agentKey: "creators", runId: run.id, workflow, system: DISCOVERY_SYSTEM, user, untrusted, schema, maxOutputTokens: 5000, effort: "low" }, deps);
    if (!r.ok) { await finish({ status: "failed", error: r.message.slice(0, 400), est_cost_pence: cost + (r.usage?.costPence ?? 0), output: { ...notes } }); if (FAIL_BLOCKED.includes(r.reason)) throw new BlockedError(r.message); throw new Error(r.message); }
    cost += r.usage.costPence; return r.data;
  };
  const block = (p: { url: string; text: string; links: string[] }, label: string) => ({ label, text: `Address: ${p.url}\nLinks on the page: ${p.links.slice(0, 60).join(" ")}\n---\n${p.text}` });

  // 1. Who looks fitting on the pages that were named.
  const seedPages = [...pages.values()];
  const c1 = verifyCandidates(await call("creator_shortlist", "From these pages only, list people or organisations that could fit a respectful partnership with an Islamic menswear and essentials brand. For each give the exact link to them found on the page, the address of the page, and one verbatim line from the page about them. Up to 12. If none fit, return none.", seedPages.map((p, i) => block(p, `page ${i + 1}`)), CANDIDATES_SCHEMA), pages);
  notes.dropped.push(...c1.dropped);
  const fresh = c1.ok.filter((c) => { const dup = haveUrl.has(pageKey(c.profile_url)) || have.has(dedupeKey({ platform: "other", handle: null, profile_url: c.profile_url })); if (dup) notes.duplicates++; return !dup; }).slice(0, MAX_PROFILES);

  // 2. A second, independent page for each one.
  const profiles: Fetched = new Map(); const reading: typeof fresh = [];
  for (const c of fresh) {
    const r = await fetchPublicPage(c.profile_url, deps.pageFetch);
    if (r.ok) { profiles.set(pageKey(r.page.url), r.page); reading.push(c); } else notes.needs_second_source.push(`${c.name.slice(0, 60)}: ${r.reason}`);
  }
  let saved = 0; const keep: Record<string, unknown>[] = [];
  if (reading.length) {
    const all: Fetched = new Map([...pages, ...profiles]);
    const user = `For each of these candidates, write a prospect record using only the supplied pages. Each needs at least two different supplied pages as sources, each with a short note and a verbatim quote. Candidates: ${reading.map((c) => `${c.name} (${c.profile_url})`).join("; ")}. Leave the contact empty unless an email address or contact link is written on a supplied page. Say what kind of creator or organisation it is, a neutral collaboration idea, and why they fit. No audience numbers.`;
    const out = (await call("creator_shortlist", user, [...all.values()].map((p, i) => block(p, `page ${i + 1}`)), PROSPECTS_SCHEMA)) as { prospects?: unknown[] };
    for (const raw of out.prospects ?? []) {
      const v = verifyProspect(raw, all, today);
      if (!v.ok) { notes.dropped.push(`${String((raw as { name?: string })?.name).slice(0, 40)}: ${v.errors[0]}`); continue; }
      const key = dedupeKey(v.value);
      if (have.has(key) || haveUrl.has(pageKey(v.value.profile_url))) { notes.duplicates++; continue; }
      const s = await saveProspect(db, v.value, "Found by the Creator Discovery Agent from public pages; check the sources before contacting anyone.");
      if (s.ok) { saved++; have.add(key); haveUrl.add(pageKey(v.value.profile_url)); keep.push({ id: s.id, name: v.value.name, sources: v.value.evidence.length }); } else if (s.duplicate) notes.duplicates++; else notes.dropped.push(`${v.value.name.slice(0, 40)}: could not be saved`);
    }
  }
  await finish({ status: "succeeded", summary: `${saved} new prospect${saved === 1 ? "" : "s"} saved as Discovered (${notes.duplicates} already known, ${notes.needs_second_source.length} need a second source)`.slice(0, 300), est_cost_pence: cost,
    output: { counts: { pages_read: pages.size, candidates: c1.ok.length, saved, duplicates: notes.duplicates, dropped: notes.dropped.length, needs_second_source: notes.needs_second_source.length }, saved: keep, ...notes, cost_pence: cost } });
  return { runId: run.id as string, saved, costPence: cost };
}
