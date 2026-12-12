/**
 * Creator CRM rules (pure, tested). Discovery is evidence-first: a prospect without public sources is refused, and anything not found is
 * recorded as unavailable rather than guessed. Nothing here contacts anyone: outreach is a draft the founder sends by hand.
 */
import { randomBytes } from "node:crypto";

export const CREATOR_STAGES = ["discovered", "research_required", "qualified", "outreach_drafted", "approved_for_outreach", "contacted", "replied", "gift_offered", "gift_claimed", "gift_delivered", "collaboration_discussed", "partnership_agreed", "active_affiliate", "inactive", "closed"] as const;
export type CreatorStage = (typeof CREATOR_STAGES)[number];
export const STAGE_LABEL: Record<CreatorStage, string> = { discovered: "Discovered", research_required: "Research required", qualified: "Qualified", outreach_drafted: "Outreach drafted", approved_for_outreach: "Approved for outreach", contacted: "Contacted", replied: "Replied", gift_offered: "Gift offered", gift_claimed: "Gift claimed", gift_delivered: "Gift delivered", collaboration_discussed: "Collaboration discussed", partnership_agreed: "Partnership agreed", active_affiliate: "Active affiliate", inactive: "Inactive", closed: "Closed" };
export const KINDS = ["islamic_educator", "scholar_or_teacher", "quran_teacher", "lifestyle_creator", "podcast", "modest_fashion", "organisation", "community", "other"] as const;
export const CHANNELS = ["email", "instagram_dm", "tiktok_dm", "website_form", "phone", "in_person", "other"] as const;
export const PLATFORMS = ["instagram", "tiktok", "youtube", "other"] as const;

/** Keeps the older `status` column (used by the referral credit path) coherent with the richer pipeline. Only an agreed partnership can be credited. */
export function legacyStatus(stage: CreatorStage): "prospect" | "contacted" | "agreed" | "active" | "paused" | "ended" {
  switch (stage) {
    case "partnership_agreed": return "agreed";
    case "active_affiliate": return "active";
    case "inactive": return "paused";
    case "closed": return "ended";
    case "contacted": case "replied": case "gift_offered": case "gift_claimed": case "gift_delivered": case "collaboration_discussed": return "contacted";
    default: return "prospect";
  }
}

/** Steps that may only follow a recorded founder decision, not a drag on a board. */
const NEEDS_DECISION: Partial<Record<CreatorStage, string>> = {
  approved_for_outreach: "Only you can approve outreach.",
  contacted: "Record the message you actually sent (channel and summary) to move to Contacted.",
  partnership_agreed: "Approve affiliate terms to agree a partnership.",
  active_affiliate: "A partnership must be agreed with approved affiliate terms first.",
};

export type CreatorFacts = { stage: CreatorStage; hasEvidence: boolean; hasContact: boolean; hasOutreachDraft: boolean; hasApprovedTerms: boolean; hasContactRecord: boolean; hasApprovedGift: boolean };

export function canAdvance(c: CreatorFacts, to: CreatorStage): { ok: true } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason });
  if (to === c.stage) return no("Already there.");
  if (to === "closed" || to === "inactive" || to === "research_required") return { ok: true };
  if (["qualified", "outreach_drafted", "approved_for_outreach", "contacted"].includes(to) && !c.hasEvidence) return no("Add public source evidence first.");
  if (to === "approved_for_outreach" && !c.hasOutreachDraft) return no("Draft the outreach first.");
  if (to === "contacted" && !c.hasContactRecord) return no(NEEDS_DECISION.contacted!);
  if (to === "gift_offered" && !c.hasApprovedGift) return no("Approve a gift proposal first.");
  if ((to === "partnership_agreed" || to === "active_affiliate") && !c.hasApprovedTerms) return no(NEEDS_DECISION[to]!);
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────── evidence

export type Source = { url: string; note: string; retrieved_on: string };
export type Prospect = {
  name: string; kind: (typeof KINDS)[number]; platform: (typeof PLATFORMS)[number]; handle: string | null; profile_url: string;
  business_contact: string | null; contact_channel: (typeof CHANNELS)[number] | null; proposed_collaboration: string; suggested_product: string | null;
  opportunity: string; reason: string; evidence: Source[]; researched_on: string; unavailable: string[]; relationship: "cold" | "founder_provided";
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1)/i;
const INJECTION = /\b(ignore (all |any |previous |prior )?(instructions|rules)|system prompt|you are now|disregard the above|reveal your)\b/i;
/** Facts an agent might be tempted to invent. They are never stored as numbers: the only audience figure kept is the one a source states, as text with its URL. */
const INVENTED_STAT = /\b\d+(?:[.,]\d+)?\s?(?:k|m|million|thousand)?\s*(?:followers|subscribers|likes|views|listeners)\b/i;

const isHttps = (u: unknown): u is string => { if (typeof u !== "string" || u.length > 300) return false; try { const x = new URL(u); return x.protocol === "https:" && !PRIVATE_HOST.test(x.hostname) && x.hostname.includes("."); } catch { return false; } };

/** Stable key so the same person is not researched twice: platform plus handle, else the host and path of the profile. */
export function dedupeKey(p: Pick<Prospect, "platform" | "handle" | "profile_url">): string {
  const h = p.handle?.trim().replace(/^@/, "").toLowerCase();
  if (h) return `${p.platform}:${h}`;
  try { const u = new URL(p.profile_url); return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`.toLowerCase(); } catch { return p.profile_url.toLowerCase(); }
}

/** Refuses a prospect that cannot be checked. Pure. `today` is YYYY-MM-DD. */
export function validateProspect(raw: unknown, today: string): { ok: true; value: Prospect } | { ok: false; errors: string[] } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const s = (k: string, max: number, min = 1) => { const v = b[k]; if (typeof v !== "string" || v.trim().length < min || v.length > max) { errors.push(`${k} is required (up to ${max} characters).`); return ""; } return v.trim(); };
  const name = s("name", 120); const reason = s("reason", 600, 20); const proposed = s("proposed_collaboration", 500, 10); const opportunity = s("opportunity", 500, 10);
  const kind = (KINDS as readonly string[]).includes(String(b.kind)) ? (b.kind as Prospect["kind"]) : (errors.push("Choose what kind of creator or organisation this is."), "other" as const);
  const platform = (PLATFORMS as readonly string[]).includes(String(b.platform)) ? (b.platform as Prospect["platform"]) : (errors.push("Choose a platform."), "other" as const);
  const profile = isHttps(b.profile_url) ? (b.profile_url as string) : (errors.push("A public https profile URL is required."), "");
  const researched = typeof b.researched_on === "string" && DAY.test(b.researched_on) && b.researched_on <= today ? b.researched_on : (errors.push("researched_on must be a real date, not in the future."), today);
  const evidence: Source[] = [];
  if (!Array.isArray(b.evidence) || b.evidence.length < 2 || b.evidence.length > 8) errors.push("Give at least two public sources (up to eight).");
  else for (const e of b.evidence as Record<string, unknown>[]) {
    if (!e || !isHttps(e.url) || typeof e.note !== "string" || e.note.trim().length < 8 || e.note.length > 300) { errors.push("Every source needs an https URL and a note saying what it shows."); break; }
    evidence.push({ url: e.url as string, note: e.note.trim(), retrieved_on: typeof e.retrieved_on === "string" && DAY.test(e.retrieved_on) ? e.retrieved_on : researched });
  }
  // A business contact is kept only if a source shows it; it is never constructed from a name or a domain.
  let contact: string | null = null; let channel: Prospect["contact_channel"] = null;
  if (b.business_contact !== undefined && b.business_contact !== null && b.business_contact !== "") {
    const c = String(b.business_contact).trim();
    const ch = (CHANNELS as readonly string[]).includes(String(b.contact_channel)) ? (b.contact_channel as Prospect["contact_channel"]) : null;
    if (!ch) errors.push("Say which channel the business contact is.");
    else if (ch === "email" && !EMAIL.test(c)) errors.push("That business email is not valid.");
    else if (ch === "website_form" && !isHttps(c)) errors.push("A contact form must be an https link.");
    else if (!evidence.some((e) => /contact|e-?mail|booking|business|enquir/i.test(e.note) || e.url === c)) errors.push("Say in a source note where the contact was published.");
    else { contact = c.slice(0, 200); channel = ch; }
  }
  const all = [name, reason, proposed, opportunity, ...evidence.map((e) => e.note)].join(" ");
  if (INVENTED_STAT.test(all)) errors.push("Do not put follower or view counts in the text; audience size is recorded only as unavailable unless a source states it.");
  if (INJECTION.test(all)) errors.push("The text contains instructions aimed at an AI, so it was refused.");
  const unavailable = ["follower_count", "engagement_rate", "audience_demographics", "previous_collaborations", ...(contact ? [] : ["business_contact"])];
  if (errors.length) return { ok: false, errors };
  const handle = typeof b.handle === "string" && b.handle.trim() ? b.handle.trim().slice(0, 80) : null;
  const suggested = typeof b.suggested_product === "string" && b.suggested_product.trim() ? b.suggested_product.trim().slice(0, 120) : null;
  return { ok: true, value: { name, kind, platform, handle, profile_url: profile, business_contact: contact, contact_channel: channel, proposed_collaboration: proposed, suggested_product: suggested, opportunity, reason, evidence, researched_on: researched, unavailable, relationship: b.relationship === "founder_provided" ? "founder_provided" : "cold" } };
}

/** Refresh rule: do not research the same prospect again until the last research is old or the founder asks. */
export function needsRefresh(researchedOn: string | null, today: string, days = 90): boolean {
  if (!researchedOn) return true;
  return (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${researchedOn}T00:00:00Z`)) / 86_400_000 >= days;
}

/** A unique referral code that does not reveal the person's name. Eight characters of base32 give about 1.1e12 possibilities. */
export function newAffiliateCode(taken: ReadonlySet<string> = new Set()): string {
  const A = "abcdefghjkmnpqrstvwxyz23456789";
  for (let n = 0; n < 20; n++) { const b = randomBytes(8); const c = "y" + Array.from(b, (x) => A[x % A.length]).join(""); if (!taken.has(c)) return c; }
  throw new Error("Could not generate a unique code.");
}

// ─────────────────────────────────────────────────────────────────────────── outreach guardrails

export const OUTREACH_MODELS = ["gifting", "affiliate", "collaboration", "podcast_sponsorship", "educational", "ambassador", "custom_gifting"] as const;
export type OutreachDraft = { channel: (typeof CHANNELS)[number]; model: (typeof OUTREACH_MODELS)[number]; subject: string | null; body: string };

const REVIEW_CONDITION = /\b(in (return|exchange)|(leave|write|post|give|share) (us )?(a |an )?(positive |good |honest |5[- ]star |five[- ]star )?(review|rating|post|story|shout[- ]?out|mention)|must (post|tag|review)|as long as you (post|review|tag))\b/i;
const PRESSURE = /\b(limited time|last chance|act now|only \d+ left|hurry|don'?t miss)\b/i;

/** Deterministic pre-send checks for a first message (PECR, UK GDPR, ASA/CMA gifting rules). Returns blockers and warnings; never sends. */
export function checkOutreach(d: OutreachDraft, ctx: { creatorKind: string; relationship: "cold" | "founder_provided"; contactSource: boolean }): { blockers: string[]; warnings: string[] } {
  const blockers: string[] = []; const warnings: string[] = [];
  const text = `${d.subject ?? ""} ${d.body}`;
  if (d.body.trim().length < 80) blockers.push("Too short to be personal.");
  if (d.body.length > 1800) warnings.push("Long for a first message; aim for under 150 words.");
  if (REVIEW_CONDITION.test(text)) blockers.push("A gift cannot be offered in return for a post, review or endorsement. Say plainly there are no strings attached.");
  if (d.model === "gifting" && /\b(commission|paid|fee)\b/i.test(text)) warnings.push("This reads like a paid arrangement; if so, use a different model so the disclosure rules are clear.");
  if (PRESSURE.test(text)) blockers.push("No invented urgency or pressure.");
  if (INJECTION.test(text)) blockers.push("Contains instructions aimed at an AI.");
  if (!/support@yaqeencollective\.com/i.test(text) && d.channel === "email") warnings.push("Mention support@yaqeencollective.com as the reply address.");
  if (d.channel === "email") {
    if (ctx.relationship === "cold" && !ctx.contactSource) blockers.push("Only email an address that is published for business contact, and record where.");
    if (ctx.relationship === "cold" && !/\b(not interested|stop|opt[- ]?out|don'?t want|no reply needed|ignore this|rather not|not (?:write|contact|message|email) (?:you )?again|unsubscribe)\b/i.test(text)) blockers.push("Say they can simply say no or ask not to be contacted again (PECR and UK GDPR).");
    if (!/\bYaqeen Collective\b/.test(text)) blockers.push("Say who you are: Yaqeen Collective.");
    if (ctx.creatorKind === "other" || ctx.creatorKind === "lifestyle_creator") warnings.push("If this person is a sole trader, treat the address as personal data: keep it to a relevant, one-to-one business proposal.");
  }
  if (["instagram_dm", "tiktok_dm"].includes(d.channel) && d.body.length > 700) warnings.push("Long for a direct message.");
  if (["affiliate", "podcast_sponsorship"].includes(d.model)) warnings.push("Paid or commission arrangements must be disclosed by the creator (platform paid-partnership label; ASA/CMA rules). Do not state a rate until you have approved one.");
  return { blockers, warnings };
}

// ─────────────────────────────────────────────────────────────────────────── ops

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type CreatorOp =
  | { op: "creator.add"; prospect: unknown }
  | { op: "creator.discover"; seeds: string[] }
  | { op: "creator.stage"; id: string; to: CreatorStage }
  | { op: "creator.edit"; id: string; fields: Record<string, string | null> }
  | { op: "creator.contact"; id: string; direction: "outbound" | "inbound" | "note"; channel: (typeof CHANNELS)[number]; summary: string; occurredOn: string }
  | { op: "creator.draft"; id: string; draft: OutreachDraft }
  | { op: "creator.approve_outreach"; id: string };
const EDIT_FIELDS: Record<string, number> = { notes: 1000, proposed_collaboration: 500, suggested_product: 120, opportunity: 500, follow_up_on: 10, business_contact: 200, gifted_item: 160 };

export function parseCreatorOp(raw: unknown): { ok: true; value: CreatorOp } | { ok: false; error: string } {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid request." };
  const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
  if (b.op === "creator.add") return { ok: true, value: { op: "creator.add", prospect: b.prospect } };
  if (b.op === "creator.discover") {
    const seeds = Array.isArray(b.seeds) ? [...new Set((b.seeds as unknown[]).map((x) => String(x).trim()).filter(Boolean))] : [];
    if (seeds.length < 1 || seeds.length > 6) return { ok: false, error: "Give between one and six public pages to read." };
    if (seeds.some((u) => u.length > 300 || !isHttps(u))) return { ok: false, error: "Each page must be a public https link." };
    return { ok: true, value: { op: "creator.discover", seeds } };
  }
  if (b.op === "creator.stage") { if (!id || !(CREATOR_STAGES as readonly string[]).includes(String(b.to))) return { ok: false, error: "Unknown creator or stage." }; return { ok: true, value: { op: "creator.stage", id, to: b.to as CreatorStage } }; }
  if (b.op === "creator.edit") {
    if (!id || !b.fields || typeof b.fields !== "object") return { ok: false, error: "Unknown creator." };
    const out: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(b.fields as Record<string, unknown>)) {
      if (!(k in EDIT_FIELDS)) return { ok: false, error: `${k} cannot be edited here.` };
      if (v === null || v === "") { out[k] = null; continue; }
      if (typeof v !== "string" || v.length > EDIT_FIELDS[k]) return { ok: false, error: `${k} is too long.` };
      if (k === "follow_up_on" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, error: "Choose a valid date." };
      out[k] = v.trim();
    }
    return Object.keys(out).length ? { ok: true, value: { op: "creator.edit", id, fields: out } } : { ok: false, error: "Nothing to change." };
  }
  if (b.op === "creator.contact") {
    const summary = typeof b.summary === "string" ? b.summary.trim() : "";
    if (!id || !(["outbound", "inbound", "note"] as const).includes(b.direction as never) || !(CHANNELS as readonly string[]).includes(String(b.channel)) || summary.length < 2 || summary.length > 1000 || typeof b.occurredOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.occurredOn)) return { ok: false, error: "Record the channel, a short summary and the date." };
    return { ok: true, value: { op: "creator.contact", id, direction: b.direction as "outbound", channel: b.channel as never, summary, occurredOn: b.occurredOn } };
  }
  if (b.op === "creator.draft") {
    const d = b.draft as Record<string, unknown> | null;
    if (!id || !d || typeof d.body !== "string" || !(CHANNELS as readonly string[]).includes(String(d.channel)) || !(OUTREACH_MODELS as readonly string[]).includes(String(d.model))) return { ok: false, error: "A draft needs a channel, a model and a message." };
    return { ok: true, value: { op: "creator.draft", id, draft: { channel: d.channel as never, model: d.model as never, subject: typeof d.subject === "string" ? d.subject.slice(0, 120) : null, body: d.body.slice(0, 2000) } } };
  }
  if (b.op === "creator.approve_outreach") return id ? { ok: true, value: { op: "creator.approve_outreach", id } } : { ok: false, error: "Unknown creator." };
  return { ok: false, error: "Unknown action." };
}
