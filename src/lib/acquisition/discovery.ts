import { dedupeKey, validateProspect, KINDS, PLATFORMS, CHANNELS, type Prospect } from "./creators";
import type { Schema } from "../ai/schema";

/**
 * Creator Discovery (Part 2A), the checks that do not depend on a model. A model may suggest who looks fitting, but it can only use pages this code
 * actually fetched: every source must be a fetched page, every quote must appear in that page's text, a contact must appear in the text, and links
 * must come from the page. Anything that fails is dropped and reported. Nothing is contacted. Pure except fetchPublicPage, which takes an injectable fetch.
 */

export const USER_AGENT = "YaqeenCollectiveResearch/1.0 (reads public pages only; respects robots.txt)";
const MAX_BYTES = 300_000; const MAX_TEXT = 6_000;
/** Login-walled or terms-restricted platforms are never fetched or scraped. A creator on one of them can still be recorded from other public sources. */
const NOT_FETCHED = /(^|\.)(instagram|tiktok|facebook|linkedin|twitter|x|threads|snapchat)\.(com|net)$/i;
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1)/i;

export type Page = { url: string; text: string; links: string[] };
export type PageResult = { ok: true; page: Page } | { ok: false; url: string; reason: string };

export function htmlToText(html: string): string {
  return html.replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/[ \t\f\v]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
export function extractLinks(html: string, base: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\s[^>]*href\s*=\s*["']([^"'#]+)["']/gi)) {
    try { const u = new URL(m[1].trim(), base); if (u.protocol === "https:") { u.hash = ""; out.add(u.toString()); } } catch { /* not a link */ }
    if (out.size >= 400) break;
  }
  return [...out];
}
export const normalise = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/** Does robots.txt allow this path for everyone (`*`)? Longest matching rule wins; Allow wins a tie. */
export function robotsAllows(robots: string, path: string): boolean {
  let applies = false; let seen = false; const rules: { allow: boolean; p: string }[] = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim(); const i = line.indexOf(":"); if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(); const v = line.slice(i + 1).trim();
    if (k === "user-agent") { if (seen && rules.length && !applies) { /* new group after a group that was not ours */ } applies = v === "*" || /yaqeen/i.test(v); seen = true; }
    else if (applies && (k === "disallow" || k === "allow") && v) rules.push({ allow: k === "allow", p: v });
  }
  let best: { allow: boolean; len: number } | null = null;
  for (const r of rules) {
    const re = new RegExp("^" + r.p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(path) && (!best || r.p.length > best.len || (r.p.length === best.len && r.allow))) best = { allow: r.allow, len: r.p.length };
  }
  return best ? best.allow : true;
}

export function checkFetchable(raw: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let u: URL; try { u = new URL(raw); } catch { return { ok: false, reason: "not a valid link" }; }
  if (u.protocol !== "https:") return { ok: false, reason: "only https pages are read" };
  if (u.username || u.password) return { ok: false, reason: "links with a login are refused" };
  if (PRIVATE_HOST.test(u.hostname) || !u.hostname.includes(".")) return { ok: false, reason: "not a public website" };
  if (NOT_FETCHED.test(u.hostname)) return { ok: false, reason: "this platform is not read automatically (login wall and terms); use a public page about the person instead" };
  return { ok: true, url: u };
}

/** Reads one public page politely: https only, robots.txt respected, no cookies or login, size and time capped, HTML or text only. */
export async function fetchPublicPage(raw: string, fetchImpl: typeof fetch = fetch): Promise<PageResult> {
  const c = checkFetchable(raw); if (!c.ok) return { ok: false, url: raw, reason: c.reason };
  const u = c.url; const get = (url: string, ms: number) => fetchImpl(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html,text/plain;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(ms) });
  try {
    const rr = await get(`${u.origin}/robots.txt`, 5000);
    if (rr.ok) { if (!robotsAllows((await rr.text()).slice(0, 100_000), u.pathname + u.search)) return { ok: false, url: raw, reason: "the site's robots.txt does not allow it" }; }
    else if (rr.status !== 404 && rr.status !== 410) return { ok: false, url: raw, reason: "robots.txt could not be read, so the page was skipped" };
    const r = await get(u.toString(), 8000);
    if (!r.ok) return { ok: false, url: raw, reason: `the page answered ${r.status}` };
    const type = r.headers.get("content-type") ?? ""; if (!/text\/(html|plain)|application\/xhtml/i.test(type)) return { ok: false, url: raw, reason: "not a text page" };
    const final = new URL(r.url || u.toString()); if (final.protocol !== "https:" || PRIVATE_HOST.test(final.hostname) || NOT_FETCHED.test(final.hostname)) return { ok: false, url: raw, reason: "it redirected somewhere that is not read" };
    const html = (await r.text()).slice(0, MAX_BYTES);
    // Addresses published only as mailto: links, and whether the page carries an enquiry form, are real page content: state them in the text so they can be quoted and verified.
    const mails = [...new Set([...html.matchAll(/href\s*=\s*["']mailto:([^"'?\s]+)/gi)].map((m) => { try { return decodeURIComponent(m[1]).trim().toLowerCase(); } catch { return ""; } }).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))].slice(0, 5);
    const hasForm = /<form[\s\S]{0,4000}?(<textarea|type\s*=\s*["']?email)/i.test(html);
    const extra = [mails.length ? `Published email addresses: ${mails.join(", ")}` : "", hasForm ? "Enquiry form on this page: yes" : ""].filter(Boolean).join("\n");
    return { ok: true, page: { url: u.toString(), text: (htmlToText(html).slice(0, MAX_TEXT) + (extra ? "\n" + extra : "")), links: extractLinks(html, final.toString()) } };
  } catch { return { ok: false, url: raw, reason: "the page could not be reached" }; }
}

// ── What the model is asked for ───────────────────────────────────────────────────────────────────────────────────────────────
const str = (min: number, max: number): Schema => ({ type: "string", minLength: min, maxLength: max });
export const CANDIDATES_SCHEMA: Schema = { type: "object", required: ["candidates"], properties: { candidates: { type: "array", minItems: 0, maxItems: 12, items: { type: "object", required: ["name", "profile_url", "seed_url", "quote"], properties: { name: str(2, 120), profile_url: str(10, 300), seed_url: str(10, 300), quote: str(12, 200) } } } } };
export const PROSPECTS_SCHEMA: Schema = { type: "object", required: ["prospects"], properties: { prospects: { type: "array", minItems: 0, maxItems: 12, items: { type: "object",
  required: ["name", "kind", "platform", "profile_url", "proposed_collaboration", "opportunity", "reason", "evidence"],
  properties: { name: str(2, 120), kind: { type: "string", enum: [...KINDS] }, platform: { type: "string", enum: [...PLATFORMS] }, handle: str(0, 80), profile_url: str(10, 300),
    business_contact: str(0, 200), contact_channel: { type: "string", enum: ["", ...CHANNELS] }, proposed_collaboration: str(10, 500), suggested_product: str(0, 120), opportunity: str(10, 500), reason: str(20, 600),
    evidence: { type: "array", minItems: 2, maxItems: 4, items: { type: "object", required: ["url", "note", "quote"], properties: { url: str(10, 300), note: str(8, 120), quote: str(12, 170) } } } } } } } };

export const DISCOVERY_SYSTEM = [
  "You help a small British Muslim lifestyle brand (Yaqeen Collective, menswear and everyday Islamic essentials) find creators, teachers and organisations that could fit a respectful partnership. You only read text supplied to you.",
  "Use ONLY what is written in the supplied pages. Never use memory or general knowledge about any person. If the pages do not show it, leave the field empty.",
  "Never invent a person, link, email address, phone number, follower count, view count, engagement rate, audience detail, previous collaboration, price or rate. Never write numbers about audience size.",
  "Every claim must be backed by a short exact quote copied from a supplied page. Quotes must be verbatim.",
  "Suggest only people or organisations whose content is clearly relevant and respectful of the faith. Never judge anyone's religious standing or rulings. Do not suggest minors or private individuals who are not publicly presenting themselves as creators or organisations.",
  "Draft nothing to send. Do not write messages. Propose a collaboration idea in neutral terms and do not state any price, rate, gift value or commitment.",
].join("\n");

// ── Deterministic verification of what the model returned ──────────────────────────────────────────────────────────────────
export type Fetched = Map<string, Page>;
export const pageKey = (u: string) => { try { const x = new URL(u); x.hash = ""; return x.toString().replace(/\/$/, ""); } catch { return u; } };
export function inPage(text: string, quote: string): boolean { const q = normalise(quote); return q.length >= 12 && normalise(text).includes(q); }

export type Candidate = { name: string; profile_url: string; seed_url: string; quote: string };
/** Candidates whose profile link really is a link on (or the address of) a page we read, and whose quote really is on it. */
export function verifyCandidates(raw: unknown, pages: Fetched): { ok: Candidate[]; dropped: string[] } {
  const ok: Candidate[] = []; const dropped: string[] = []; const seen = new Set<string>();
  const list = Array.isArray((raw as { candidates?: unknown })?.candidates) ? (raw as { candidates: Candidate[] }).candidates : [];
  for (const c of list) {
    const seed = pages.get(pageKey(String(c?.seed_url ?? "")));
    if (!seed) { dropped.push(`${String(c?.name).slice(0, 40)}: the source page was not one that was read`); continue; }
    if (!inPage(seed.text, String(c.quote))) { dropped.push(`${c.name.slice(0, 40)}: the quote is not on the page`); continue; }
    const target = pageKey(String(c.profile_url));
    if (!(target === pageKey(seed.url) || seed.links.some((l) => pageKey(l) === target))) { dropped.push(`${c.name.slice(0, 40)}: that link is not on the page`); continue; }
    if (seen.has(target)) continue; seen.add(target); ok.push(c);
  }
  return { ok, dropped };
}

/** The full check of a proposed prospect against the pages that were read. Returns a storable Prospect or the reasons it was refused. */
export function verifyProspect(raw: unknown, pages: Fetched, today: string): { ok: true; value: Prospect } | { ok: false; errors: string[] } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const ev = Array.isArray(b.evidence) ? (b.evidence as { url?: unknown; note?: unknown; quote?: unknown }[]) : [];
  const used = new Set<string>(); const evidence: { url: string; note: string }[] = [];
  for (const e of ev) {
    const page = pages.get(pageKey(String(e?.url ?? "")));
    if (!page) { errors.push("A source was not a page that was read."); continue; }
    if (!inPage(page.text, String(e.quote ?? ""))) { errors.push("A quoted line is not on the page it cites."); continue; }
    if (used.has(pageKey(page.url))) continue; used.add(pageKey(page.url));
    evidence.push({ url: page.url, note: `${String(e.note).trim().slice(0, 110)}. Page says: "${String(e.quote).trim().slice(0, 170)}"`.slice(0, 300) });
  }
  if (evidence.length < 2) errors.push("Fewer than two different pages back this up.");
  // A contact is kept only if it is written on a page that was read.
  const contact = typeof b.business_contact === "string" ? b.business_contact.trim() : "";
  let contactOk = "";
  if (contact) {
    const all = [...pages.values()];
    const found = b.contact_channel === "website_form" ? all.some((p) => p.links.some((l) => pageKey(l) === pageKey(contact))) : all.some((p) => normalise(p.text).includes(normalise(contact)));
    if (found) contactOk = contact; else errors.push("The contact is not written on any page that was read.");
  }
  const profile = pages.get(pageKey(String(b.profile_url ?? "")));
  if (!profile && !(typeof b.platform === "string" && /instagram|tiktok|youtube/.test(b.platform))) errors.push("The profile link was not a page that was read.");
  const cleaned = { ...b, evidence, business_contact: contactOk || null, contact_channel: contactOk ? b.contact_channel : null, handle: b.handle || null, suggested_product: b.suggested_product || null, researched_on: today, relationship: "cold" };
  const v = validateProspect(cleaned, today);
  if (!v.ok) errors.push(...v.errors);
  return errors.length || !v.ok ? { ok: false, errors: [...new Set(errors)] } : { ok: true, value: v.value };
}
export { dedupeKey };
