import type { AdminDb } from "../admin-route";
import { generate, type GenerateDeps } from "../ai/generate";
import type { Schema } from "../ai/schema";
import { BlockedError, type Job } from "./queue";
import { CANDIDATES_SCHEMA, checkFetchable, fetchPublicPage, inPage, pageKey, verifyCandidates, type Fetched } from "../acquisition/discovery";
import { composeDraft, qualify, type Evidence, type Segment } from "../outreach/crm";
import { submitDraft } from "../outreach/propose";
import type { Ctx } from "../outreach/gate";

/**
 * B2B Prospecting (wholesale agent, workflow prospect_list). Research comes from PUBLIC PAGES THE FOUNDER SAVED (site_content `config.research_seeds`
 * key `b2b`, or the job payload), read politely by code (robots.txt, no private addresses). The model only reads those pages; every organisation, fact and
 * contact it returns is verified against the page text (verbatim quote, link on the page, e-mail printed on the page) before anything is saved. Saved into
 * the existing CRM (crm_organisations, crm_evidence, crm_contacts) and, for qualified organisations with a published contact, a template draft goes through
 * the existing outreach gate into the approvals queue. Nothing is sent. At most two model calls per run; spend, pause and caps are enforced by generate().
 */
const MAX_SEEDS = 6, MAX_ORGS = 6, ROTATE = 3, MAX_PAGES = 8;
const RELEVANT_LINK = /(directory|list|stockist|exhibitor|find|school|academy|mosque|masjid|retail|shop|event|supplier|partner)/i;
const SEGMENTS = ["masjid", "academy", "event", "nikah_wedding", "retailer", "corporate_gifting", "other"] as const;
const SIGNALS = ["audience", "gifting_occasion", "buys_apparel", "uk_based", "contact_published", "recent_activity"] as const;
const str = (min: number, max: number): Schema => ({ type: "string", minLength: min, maxLength: max });
export const ORG_SCHEMA: Schema = { type: "object", required: ["organisations"], properties: { organisations: { type: "array", minItems: 0, maxItems: MAX_ORGS, items: { type: "object",
  required: ["name", "website", "segment", "facts", "opportunity", "suggested_products"],
  properties: { name: str(2, 120), website: str(10, 300), segment: { type: "string", enum: [...SEGMENTS] }, contact_email: str(0, 120), contact_name: str(0, 80), contact_page_url: str(0, 300), opportunity: str(10, 300), suggested_products: str(3, 200),
    facts: { type: "array", minItems: 2, maxItems: 6, items: { type: "object", required: ["signal", "fact", "url", "quote"], properties: { signal: { type: "string", enum: [...SIGNALS] }, fact: str(8, 300), url: str(10, 300), quote: str(12, 200) } } } } } } } };
export const PROSPECT_SYSTEM = [
  "You help a small British Muslim lifestyle brand (Yaqeen Collective: premium Islamic menswear, kufis, shemaghs, djellabas, prayer essentials and gifts) find organisations that could buy in bulk or partner: mosques, Islamic schools and hifdh academies, Islamic retailers, event organisers, nikah and wedding businesses, corporate Ramadan gifting. You only read text supplied to you.",
  "Use ONLY what is written in the supplied pages. Never use memory. If the pages do not show it, leave it out or empty.",
  "Never invent an organisation, website, e-mail address, phone number, person, size, audience figure, event date or price. A contact e-mail may be given ONLY if it is printed on a supplied page (a line starting 'Published email addresses:' counts). Give contact_page_url ONLY if it is the organisation's own contact or enquiries page, a link found on a supplied page; a line 'Enquiry form on this page: yes' shows a form exists. A fact is only valid with a short VERBATIM quote copied from a supplied page.",
  "Signals: uk_based (the page shows it operates in the UK), contact_published (a business contact is printed), audience (people it serves or reaches), gifting_occasion (events, Ramadan, Eid, nikah, graduations, fundraisers), buys_apparel (sells or distributes clothing or gifts), recent_activity.",
  "Write each fact as one plain sentence that starts with the organisation's name and could follow the words \"I saw that\", for example \"Masjid Noor holds an annual Ramadan fundraiser\".",
  "Write nothing to send. Describe the opportunity in neutral terms with no price, discount or commitment.",
].join("\n");

type Dossier = { contact_page_url?: string; name: string; website: string; segment: Segment; contact_email?: string; contact_name?: string; opportunity: string; suggested_products: string; facts: { signal: (typeof SIGNALS)[number]; fact: string; url: string; quote: string }[] };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return null; } };

/** Pure check of one dossier against the pages that were read. Returns the storable record or why it was refused. */
export function verifyDossier(raw: unknown, pages: Fetched): { ok: true; value: Dossier & { domain: string; facts: Dossier["facts"] } } | { ok: false; error: string } {
  const d = raw as Dossier; const domain = hostOf(String(d?.website ?? "")); if (!domain) return { ok: false, error: "no valid website" };
  const mine = [...pages.values()].filter((p) => hostOf(p.url) === domain); if (!mine.length) return { ok: false, error: "the organisation's own site was not read" };
  const facts = (Array.isArray(d.facts) ? d.facts : []).filter((f) => SIGNALS.includes(f?.signal) && pages.has(pageKey(String(f.url))) && inPage(pages.get(pageKey(String(f.url)))!.text, String(f.quote)));
  const onOwnSite = facts.filter((f) => hostOf(f.url) === domain);
  if (facts.length < 2 || !onOwnSite.length) return { ok: false, error: "fewer than two verified facts, or none from its own site" };
  let email = String(d.contact_email ?? "").trim().toLowerCase();
  if (email && !(EMAIL.test(email) && mine.some((p) => p.text.toLowerCase().includes(email)))) email = "";   // only an address printed on its own site
  let contactPage = String(d.contact_page_url ?? "").trim();
  if (contactPage) { const k = pageKey(contactPage); const known = pages.has(k) || mine.some((p) => p.links.some((l) => pageKey(l) === k)); if (!(hostOf(contactPage) === domain && contactPage.startsWith("https://") && known)) contactPage = ""; }
  const hasForm = Boolean(contactPage) && pages.has(pageKey(contactPage)) && /Enquiry form on this page: yes/.test(pages.get(pageKey(contactPage))!.text);
  const extraFacts = contactPage ? [{ signal: "contact_published" as const, fact: `${d.name} has an official contact page${hasForm ? " with an enquiry form" : ""}`, url: contactPage, quote: "" }] : [];
  return { ok: true, value: { ...d, domain, facts: [...facts, ...extraFacts], contact_email: email || undefined } };
}

type Deps = GenerateDeps & { pageFetch?: typeof fetch; now?: Date };
export async function runProspectDiscovery(db: AdminDb, job: Pick<Job, "id"> & Partial<Pick<Job, "payload">>, deps: Deps = {}): Promise<{ runId: string; saved: number; drafts: number; costPence: number }> {
  const today = (deps.now ?? new Date()).toISOString().slice(0, 10);
  // Autonomous source selection: the founder's saved list is ROTATED (three pages a run, a cursor remembers where it stopped), and each page's own
  // directory-style links on the same site are followed one step. Code only, no model cost. A payload (manual run) overrides the saved list.
  let seedList = ((job.payload?.seeds as unknown[]) ?? []).map(String); let rotate = false; let all: string[] = [];
  if (!seedList.length) { const { data } = await db.from("site_content").select("value").eq("key", "config.research_seeds").maybeSingle(); const v = (data?.value as { b2b?: unknown[] } | undefined)?.b2b; all = Array.isArray(v) ? [...new Set(v.map(String))].filter((u) => checkFetchable(u).ok) : []; rotate = true; }
  let cursor = 0;
  if (rotate && all.length) { const { data } = await db.from("site_content").select("value").eq("key", "config.research_cursor").maybeSingle(); cursor = Number((data?.value as { b2b?: number } | undefined)?.b2b ?? 0) % all.length; seedList = Array.from({ length: Math.min(ROTATE, all.length) }, (_, i) => all[(cursor + i) % all.length]); }
  const seeds = [...new Set(seedList)].filter((u) => checkFetchable(u).ok).slice(0, MAX_SEEDS);
  if (!seeds.length) throw new BlockedError("No research pages saved. Add public https pages (directories, lists, event exhibitor pages) under Settings > research pages, or pass them when running.");
  const probe = await db.from("crm_organisations").select("name,domain").limit(5000);
  if (probe.error) throw new BlockedError("The CRM tables are not available.");
  const haveDomain = new Set(((probe.data ?? []) as { domain: string | null }[]).map((r) => r.domain).filter(Boolean) as string[]);
  const haveName = new Set(((probe.data ?? []) as { name: string }[]).map((r) => r.name.toLowerCase()));

  const { data: run } = await db.from("ai_runs").insert({ agent_key: "wholesale", trigger: "manual", workflow: "prospect_list", data_sources: ["public pages saved by the founder"], job_id: job.id }).select("id").single();
  if (!run) throw new Error("Could not start the run.");
  const finish = (patch: Record<string, unknown>) => db.from("ai_runs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", run.id);
  const notes = { pages_skipped: [] as string[], dropped: [] as string[], duplicates: 0 };
  let cost = 0;
  const pages: Fetched = new Map();
  for (const s of seeds) { const r = await fetchPublicPage(s, deps.pageFetch); if (r.ok) pages.set(pageKey(r.page.url), r.page); else notes.pages_skipped.push(`${s.slice(0, 80)}: ${r.reason}`); }
  for (const sp of [...pages.values()]) {   // one step of same-site expansion, only directory-like links, capped
    let added = 0; const host = hostOf(sp.url);
    for (const l of sp.links) { if (pages.size >= MAX_PAGES || added >= 2) break; if (hostOf(l) !== host || pages.has(pageKey(l)) || !RELEVANT_LINK.test(l) || !checkFetchable(l).ok) continue; const r = await fetchPublicPage(l, deps.pageFetch); if (r.ok) { pages.set(pageKey(r.page.url), r.page); added++; } }
  }
  if (rotate && all.length) {
    const value = { b2b: (cursor + ROTATE) % all.length };
    const u = await db.from("site_content").update({ value }).eq("key", "config.research_cursor").select("key");
    if (!u.error && !(u.data ?? []).length) await db.from("site_content").insert({ key: "config.research_cursor", value });
  }
  if (!pages.size) { await finish({ status: "failed", error: "No page could be read.", output: notes }); throw new BlockedError(`None of the pages could be read: ${notes.pages_skipped.join("; ").slice(0, 300)}`); }
  const block = (p: { url: string; text: string; links: string[] }, label: string) => ({ label, text: `Address: ${p.url}\nLinks on the page: ${p.links.slice(0, 60).join(" ")}\n---\n${p.text}` });
  const call = async (user: string, untrusted: { label: string; text: string }[], schema: Schema) => {
    const r = await generate(db, { agentKey: "wholesale", runId: run.id, workflow: "prospect_list", system: PROSPECT_SYSTEM, user, untrusted, schema, maxOutputTokens: 5000, effort: "low" }, deps);
    if (!r.ok) { await finish({ status: "failed", error: r.message.slice(0, 400), est_cost_pence: cost, output: notes }); throw new BlockedError(r.message); }
    cost += r.usage.costPence; return r.data;
  };

  // 1. Which organisations on the saved pages look like buyers or partners (their own link and a verbatim quote are required).
  const c1 = verifyCandidates(await call("From these pages only, list UK organisations that could buy in bulk or partner with an Islamic menswear and gifting brand: mosques, schools and academies, retailers, event organisers, wedding businesses, corporate gifting. For each give the exact link to its own website found on the page, the page it was found on, and a short verbatim quote from that page mentioning it.", [...pages.values()].map((p, i) => block(p, `page ${i + 1}`)), CANDIDATES_SCHEMA), pages);
  notes.dropped.push(...c1.dropped);
  const fresh = c1.ok.filter((c) => { const dom = hostOf(c.profile_url); const dup = !dom || haveDomain.has(dom) || haveName.has(c.name.toLowerCase()); if (dup) notes.duplicates++; return !dup; }).slice(0, MAX_ORGS);

  // 2. Read each organisation's own site and build a verified dossier.
  const own: Fetched = new Map(); const reading: typeof fresh = [];
  for (const c of fresh) {
    const home = await fetchPublicPage(c.profile_url, deps.pageFetch); if (!home.ok) { notes.dropped.push(`${c.name.slice(0, 40)}: own site not readable (${home.reason})`); continue; }
    own.set(pageKey(home.page.url), home.page); reading.push(c);
    const more = home.page.links.filter((l) => hostOf(l) === hostOf(c.profile_url) && /contact|enquir|get-in-touch|about/i.test(l)).sort((a, b) => Number(/contact|enquir|get-in-touch/i.test(b)) - Number(/contact|enquir|get-in-touch/i.test(a))).slice(0, 2);
    for (const l of more) { const r = await fetchPublicPage(l, deps.pageFetch); if (r.ok) own.set(pageKey(r.page.url), r.page); }
  }
  let saved = 0, drafts = 0; const keep: Record<string, unknown>[] = [];
  if (reading.length) {
    const all: Fetched = new Map([...pages, ...own]);
    const out = (await call(`For each of these organisations write a dossier using only the supplied pages, with at least two facts, each with its own verbatim quote and the page address it came from: ${reading.map((c) => `${c.name} (${c.profile_url})`).join("; ")}. Suggest which of our products could fit (kufis, shemaghs, thobes, prayer essentials, gift sets) and the kind of opportunity.`, [...all.values()].map((p, i) => block(p, `page ${i + 1}`)), ORG_SCHEMA)) as { organisations?: unknown[] };
    const { data: sup } = await db.from("crm_suppressions").select("value"); const { data: known } = await db.from("crm_contacts").select("email").limit(2000);
    for (const raw of out.organisations ?? []) {
      const v = verifyDossier(raw, all); if (!v.ok) { notes.dropped.push(`${String((raw as { name?: string })?.name).slice(0, 40)}: ${v.error}`); continue; }
      const d = v.value; if (haveDomain.has(d.domain)) { notes.duplicates++; continue; }
      const ORDER = ["gifting_occasion", "recent_activity", "audience", "buys_apparel", "contact_published", "uk_based"];
      const ev: Evidence[] = [...d.facts].sort((a, b) => ORDER.indexOf(a.signal) - ORDER.indexOf(b.signal)).map((f) => ({ fact: f.fact, sourceUrl: f.url, inferred: false, signal: f.signal }));
      const q = qualify(ev);
      const ins = await db.from("crm_organisations").insert({ name: d.name, segment: d.segment, domain: d.domain, website: d.website, country: "GB", qualification_score: q.score, status: q.status === "qualified" ? "qualified" : q.status === "disqualified" ? "disqualified" : "researched", next_action: d.opportunity.slice(0, 300) }).select("id").single();
      if (ins.error || !ins.data) { notes.dropped.push(`${d.name.slice(0, 40)}: not saved (${ins.error?.message?.slice(0, 80) ?? "unknown"})`); continue; }
      haveDomain.add(d.domain); haveName.add(d.name.toLowerCase()); saved++;
      await db.from("crm_evidence").insert(d.facts.map((f) => ({ organisation_id: ins.data.id, fact: f.fact, source_url: f.url, signal: f.signal, inferred: false, retrieved_on: today })));
      let contactId: string | null = null;
      if (d.contact_email) { const c = await db.from("crm_contacts").insert({ organisation_id: ins.data.id, name: d.contact_name || null, email: d.contact_email, address_status: d.contact_email.endsWith("@" + d.domain) ? "verified" : "risky", is_individual: false, lawful_basis: "B2B legitimate interest: business address published by the organisation itself" }).select("id").single(); contactId = c.data?.id ?? null; }
      let draftId: string | null = null;
      if (q.status === "qualified" && contactId && d.contact_email) {
        const framework = d.segment === "masjid" ? "masjid_partnership" : d.segment === "event" ? "event_sponsorship" : d.segment === "nikah_wedding" ? "nikah_gifting" : d.segment === "corporate_gifting" ? "corporate_gifting" : "prospecting";
        const dr = composeDraft({ framework, contactName: d.contact_name || null, orgName: d.name, senderName: "Yaqeen Collective", ownDomain: "yaqeencollective.com", optOutLine: "If you would rather not hear from us, reply STOP and we will not contact you again.", evidence: ev, ask: `We think ${d.suggested_products.slice(0, 120)} could suit you. Would you like us to send a short, private quote?` });
        if (!dr.error) {
          const ctx: Ctx = { ownDomains: ["yaqeencollective.com"], suppressed: new Set(((sup ?? []) as { value: string }[]).map((s) => s.value)), liveThreads: [], sentToday: 0, dailyLimit: 5, sentToRecipientRecently: 0, perRecipientLimit: 1, knownDomains: new Set(((known ?? []) as { email: string | null }[]).map((k) => (k.email ?? "").split("@")[1]).filter(Boolean)), killSwitch: false, unsubscribeLine: "If you would rather not hear from us, reply STOP and we will not contact you again." };
          try { const r = await submitDraft(db, { lane: "sales", to: d.contact_email, subject: dr.subject, body: dr.body, recipientOrg: d.name, orgDomain: d.domain, addressStatus: d.contact_email.endsWith("@" + d.domain) ? "verified" : "risky", claims: dr.claims, recipientIsIndividual: false, hasConsentOrB2BBasis: true }, ctx, { framework, organisationId: ins.data.id, evidence: ev }); draftId = r.draftId; drafts++; } catch { /* the organisation is still saved */ }
        }
      }
      keep.push({ id: ins.data.id, name: d.name, segment: d.segment, score: q.score, status: q.status, contact: Boolean(contactId), draft: draftId, products: d.suggested_products.slice(0, 120) });
    }
  }
  await finish({ status: "succeeded", summary: `${saved} new prospect${saved === 1 ? "" : "s"} saved, ${drafts} draft${drafts === 1 ? "" : "s"} awaiting approval (${notes.duplicates} already known, ${notes.dropped.length} dropped by verification)`.slice(0, 300), est_cost_pence: cost,
    output: { counts: { pages_read: pages.size, candidates: c1.ok.length, saved, drafts, duplicates: notes.duplicates, dropped: notes.dropped.length }, saved: keep, ...notes, cost_pence: cost } });
  return { runId: run.id as string, saved, drafts, costPence: cost };
}
