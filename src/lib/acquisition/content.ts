/**
 * Content calendar rules (pure, tested). The database enforces the same invariants (migration 022), so a route cannot skip them.
 * Nothing here posts, schedules or contacts anyone: it decides what a founder may do next with a draft.
 */
import { checkEntry, type CatalogueItem } from "../agents/content-pack";
import type { LibraryAsset } from "../content-library";

export const STAGES = ["idea", "draft", "awaiting_assets", "in_production", "ready_for_review", "approved", "scheduled", "published", "analysed", "archived"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = { idea: "Idea", draft: "Draft", awaiting_assets: "Awaiting assets", in_production: "In production", ready_for_review: "Ready for review", approved: "Approved", scheduled: "Scheduled", published: "Published", analysed: "Analysed", archived: "Archived" };

export const PILLARS = ["product_education", "islamic_lifestyle", "problem_solution", "reminders", "gifting", "brand_story", "customer_experiences"] as const;
export type Pillar = (typeof PILLARS)[number];
export const PILLAR_LABEL: Record<Pillar, string> = { product_education: "Product education", islamic_lifestyle: "Islamic lifestyle", problem_solution: "Problem and solution", reminders: "Meaningful reminders", gifting: "Gifting", brand_story: "Brand storytelling", customer_experiences: "Customer experiences" };
export const DEFAULT_WEIGHTS: Record<Pillar, number> = { product_education: 25, islamic_lifestyle: 20, problem_solution: 15, reminders: 10, gifting: 15, brand_story: 10, customer_experiences: 5 };

export type PublishState = "none" | "exported" | "manually_posted" | "platform_confirmed";
export type Item = {
  id: string; stage: Stage; pillar: Pillar; platform: "instagram" | "tiktok" | "both"; format: string; title: string;
  hook: string | null; script: string | null; caption: string | null; cta: string | null; hashtags: string[]; on_screen_text: string[];
  asset_ids: string[]; product_handles: string[]; publish_on: string | null; religious: boolean; religious_sources: unknown[]; religious_approved_at: string | null;
  flags: string[]; approved_at: string | null; publish_state: PublishState; platform_ref: string | null; missing_footage: string | null;
};

/** Normalises founder-entered weights (any non-negative numbers) so they total 100. All zero falls back to the defaults. */
export function normaliseWeights(raw: unknown): Record<Pillar, number> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const w = Object.fromEntries(PILLARS.map((p) => [p, Math.max(0, Number(src[p]) || 0)])) as Record<Pillar, number>;
  const total = PILLARS.reduce((s, p) => s + w[p], 0);
  if (total <= 0) return { ...DEFAULT_WEIGHTS };
  const out = Object.fromEntries(PILLARS.map((p) => [p, Math.round((w[p] / total) * 100)])) as Record<Pillar, number>;
  const drift = 100 - PILLARS.reduce((s, p) => s + out[p], 0);
  const top = PILLARS.reduce((a, b) => (out[b] > out[a] ? b : a));
  out[top] += drift;
  return out;
}

/**
 * How many of `n` posts each pillar gets, by largest remainder, so the plan follows the founder's balance.
 * `unavailable` pillars (for example customer experiences before any authorised customer content exists) get zero and their share is redistributed.
 */
export function allocatePillars(weights: Record<Pillar, number>, n: number, unavailable: Pillar[] = []): Record<Pillar, number> {
  const usable = PILLARS.filter((p) => !unavailable.includes(p) && weights[p] > 0);
  const out = Object.fromEntries(PILLARS.map((p) => [p, 0])) as Record<Pillar, number>;
  if (!usable.length || n <= 0) return out;
  const total = usable.reduce((s, p) => s + weights[p], 0);
  const shares = usable.map((p) => ({ p, exact: (weights[p] / total) * n }));
  for (const s of shares) out[s.p] = Math.floor(s.exact);
  let left = n - shares.reduce((s, x) => s + out[x.p], 0);
  for (const s of [...shares].sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)) || weights[b.p] - weights[a.p])) { if (left <= 0) break; out[s.p]++; left--; }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────── what the founder may do next

const idx = (s: Stage) => STAGES.indexOf(s);
export type Verdict = { ok: true } | { ok: false; reason: string };
const no = (reason: string): Verdict => ({ ok: false, reason });

/** Blockers that must be cleared before a draft can be approved. Pure; the same list is shown to the founder. */
export function approvalBlockers(i: Item, products: Pick<CatalogueItem, "handle" | "status">[]): string[] {
  const b: string[] = [];
  if (!i.hook && !i.caption && !i.script) b.push("Add a hook, script or caption.");
  if (!i.asset_ids.length) b.push("Choose at least one approved asset.");
  if (i.missing_footage && !/^none\b/i.test(i.missing_footage.trim())) b.push("Missing footage still needs to be supplied.");
  if (i.religious && !i.religious_sources.length) b.push("Religious content needs a named source.");
  for (const h of i.product_handles) { const p = products.find((x) => x.handle === h); if (!p) b.push(`Product ${h} is not in the catalogue.`); else if (p.status === "coming_soon" && i.cta && /\b(shop|buy|order)\b/i.test(i.cta)) b.push(`${h} is not on sale: the call to action must be the waiting list.`); }
  return b;
}

/**
 * Whether an item may move to `to`. The platform-truth rules: it can only be "scheduled" once a platform confirmed a scheduled post,
 * and "published" once it was posted (by the platform, or by the founder by hand after exporting).
 */
export function canMove(i: Item, to: Stage, products: Pick<CatalogueItem, "handle" | "status">[] = []): Verdict {
  if (i.stage === to) return no("Already there.");
  if (to === "archived") return { ok: true };
  if (i.stage === "archived") return to === "idea" || to === "draft" ? { ok: true } : no("Restore an archived item to idea or draft first.");
  if (idx(to) < idx(i.stage)) return i.stage === "published" || i.stage === "analysed" ? no("A published item cannot go back; archive it or make a new item.") : { ok: true };
  if (to === "approved") {
    if (i.stage !== "ready_for_review") return no("Only an item that is ready for review can be approved.");
    const b = approvalBlockers(i, products); if (b.length) return no(b[0]);
    if (i.religious && !i.religious_approved_at) return no("Approve the religious content first (sources checked by you).");
    return { ok: true };
  }
  if (to === "scheduled") {
    if (i.stage !== "approved") return no("Approve it first.");
    if (!i.publish_on) return no("Choose a publish date.");
    return i.publish_state === "platform_confirmed" ? { ok: true } : no("Scheduled means a platform confirmed it. Without an API connection, keep it Approved and export it.");
  }
  if (to === "published") {
    if (!["approved", "scheduled"].includes(i.stage)) return no("Approve it first.");
    return i.publish_state === "manually_posted" || i.publish_state === "platform_confirmed" ? { ok: true } : no("Export it and record when you posted it, or wait for the platform's confirmation.");
  }
  if (to === "analysed") return i.stage === "published" ? { ok: true } : no("Only a published item can be analysed.");
  // forward through the production stages one at a time is not required (an idea can go straight to a draft), but never past review without approval
  if (idx(to) > idx("ready_for_review")) return no("Use the approval step.");
  return { ok: true };
}

/** Items a batch approval may touch: ready for review, no blockers, no flags, and not religious (those are approved one by one). */
export function batchEligible(items: Item[], products: Pick<CatalogueItem, "handle" | "status">[]): { eligible: string[]; skipped: { id: string; reason: string }[] } {
  const eligible: string[] = []; const skipped: { id: string; reason: string }[] = [];
  for (const i of items) {
    const reason = i.stage !== "ready_for_review" ? "Not ready for review." : i.religious ? "Religious content is approved one by one." : i.flags.length ? `Flagged: ${i.flags[0]}` : (approvalBlockers(i, products)[0] ?? "");
    if (reason) skipped.push({ id: i.id, reason }); else eligible.push(i.id);
  }
  return { eligible, skipped };
}

/** The same claim rules the Content Agent's output must pass, applied to anything the founder writes or edits. Flags warn; they do not delete text. */
export function claimFlags(i: Pick<Item, "hook" | "script" | "caption" | "cta" | "on_screen_text" | "asset_ids" | "product_handles">, catalogue: CatalogueItem[], library: LibraryAsset[] = []): string[] {
  const handle = i.product_handles[0];
  if (!handle) return [];
  const source = catalogue.map((p) => [p.title, p.subtitle, p.type, p.summary, p.specs, p.highlights].join(" ")).join("\n");
  const p = catalogue.find((c) => c.handle === handle);
  const cta = i.cta ?? "Learn more";
  const entry = { product_handle: handle, hook: i.hook ?? "", script: i.script ?? "", caption: i.caption ?? "", on_screen_text: i.on_screen_text, cta: { type: p?.status === "coming_soon" ? "waitlist" : p?.status === "showcase" ? "explore" : /\b(shop|buy|order)\b/i.test(cta) ? "shop" : "explore", text: cta }, assets: i.asset_ids.filter((a) => /^(photo:|lib:|site:)/.test(a)) };
  return checkEntry(entry as never, catalogue, source, library, "other");
}

// ─────────────────────────────────────────────────────────────────────────── ops

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const oneOf = <T extends readonly string[]>(l: T, v: unknown): v is T[number] => typeof v === "string" && (l as readonly string[]).includes(v);
const validDay = (s: unknown): s is string => typeof s === "string" && DAY.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const txt = (v: unknown, max: number) => (v === undefined || v === null || v === "" ? null : typeof v === "string" && v.trim().length <= max ? v.trim() : undefined);
const list = (v: unknown, max: number, each: number): string[] | undefined => (v === undefined ? [] : Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string" && x.trim().length > 0 && x.length <= each) ? v.map((x: string) => x.trim()) : undefined);

/** Fields a founder (or a single-section regeneration) may change. Anything else is refused. */
export const EDITABLE = ["title", "pillar", "platform", "format", "objective", "audience", "hook", "structure", "script", "visual_direction", "missing_footage", "caption", "cta", "commercial_purpose", "publish_on", "religious"] as const;
const LIMITS: Record<string, number> = { title: 160, objective: 200, audience: 200, hook: 200, structure: 400, script: 4000, visual_direction: 1500, missing_footage: 600, caption: 2200, cta: 120, commercial_purpose: 300 };

export type ContentOp =
  | { op: "item.create"; fields: Record<string, unknown> }
  | { op: "item.edit"; id: string; fields: Record<string, unknown> }
  | { op: "item.stage"; id: string; to: Stage }
  | { op: "item.approve"; id: string; acknowledge: boolean }
  | { op: "item.reject"; id: string; note: string }
  | { op: "item.regenerate"; id: string; section: "hook" | "caption" | "script" | "cta"; note: string | null }
  | { op: "item.religious_approve"; id: string }
  | { op: "item.batch_approve"; ids: string[] }
  | { op: "item.reschedule"; id: string; publishOn: string }
  | { op: "item.export"; id: string }
  | { op: "item.manual_post"; id: string; postedOn: string }
  | { op: "item.confirm_platform"; id: string; platformRef: string }
  | { op: "settings.weights"; weights: Record<Pillar, number>; weeklyTarget: number }
  | { op: "settings.ramadan"; start: string | null; eid: string | null; confirmed: boolean; note: string | null };

export function cleanFields(raw: unknown): { ok: true; fields: Record<string, unknown> } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const f: Record<string, unknown> = {};
  for (const k of Object.keys(b)) {
    if (k === "hashtags") { const l = list(b[k], 15, 40); if (!l) return { ok: false, error: "Hashtags: up to 15, each short." }; f[k] = l.map((h) => h.replace(/^#*/, "").replace(/\s+/g, "")); continue; }
    if (k === "on_screen_text") { const l = list(b[k], 12, 80); if (!l) return { ok: false, error: "On-screen text: up to 12 short lines." }; f[k] = l; continue; }
    if (k === "asset_ids") { const l = list(b[k], 30, 80); if (!l || l.some((a) => !/^(photo:[a-z0-9-]+:\d{1,2}|lib:[A-Za-z0-9_-]+|site:[a-z-]+)$/.test(a))) return { ok: false, error: "Assets must be catalogue photos, library items or site assets." }; f[k] = l; continue; }
    if (k === "product_handles") { const l = list(b[k], 10, 120); if (!l || l.some((h) => !/^[a-z0-9-]+$/.test(h))) return { ok: false, error: "Choose products from the catalogue." }; f[k] = l; continue; }
    if (k === "shot_list") { if (!Array.isArray(b[k]) || (b[k] as unknown[]).length > 30 || !(b[k] as unknown[]).every((s) => typeof s === "string" && s.length <= 240)) return { ok: false, error: "Shot list: up to 30 short lines." }; f[k] = b[k]; continue; }
    if (k === "religious_sources") { const s = b[k]; if (!Array.isArray(s) || s.length > 6 || !s.every((x) => x && typeof x === "object" && typeof (x as Record<string, unknown>).reference === "string" && String((x as Record<string, unknown>).reference).length <= 200 && typeof (x as Record<string, unknown>).url === "string" && /^https:\/\//.test(String((x as Record<string, unknown>).url)))) return { ok: false, error: "Each religious source needs a reference and an https link." }; f[k] = s; continue; }
    if (!(EDITABLE as readonly string[]).includes(k)) return { ok: false, error: `${k} cannot be edited here.` };
    const v = b[k];
    if (k === "pillar") { if (!oneOf(PILLARS, v)) return { ok: false, error: "Choose a pillar." }; f[k] = v; }
    else if (k === "platform") { if (!oneOf(["instagram", "tiktok", "both"] as const, v)) return { ok: false, error: "Choose a platform." }; f[k] = v; }
    else if (k === "format") { if (!oneOf(["reel", "carousel", "story", "photo", "video"] as const, v)) return { ok: false, error: "Choose a format." }; f[k] = v; }
    else if (k === "publish_on") { if (v !== null && !validDay(v)) return { ok: false, error: "Choose a valid date." }; f[k] = v; }
    else if (k === "religious") { f[k] = v === true; }
    else { const t = txt(v, LIMITS[k] ?? 200); if (t === undefined) return { ok: false, error: `${k} is too long.` }; f[k] = t; }
  }
  return { ok: true, fields: f };
}

export function parseContentOp(raw: unknown): { ok: true; value: ContentOp } | { ok: false; error: string } {
  const b = raw as Record<string, unknown> | null;
  if (!b || typeof b !== "object" || typeof b.op !== "string") return { ok: false, error: "Invalid request." };
  const id = typeof b.id === "string" && UUID.test(b.id) ? b.id : null;
  switch (b.op) {
    case "item.create": { const c = cleanFields(b.fields); if (!c.ok) return c; if (typeof c.fields.title !== "string" || !c.fields.title) return { ok: false, error: "Give it a title." }; if (!c.fields.pillar) return { ok: false, error: "Choose a pillar." }; return { ok: true, value: { op: "item.create", fields: c.fields } }; }
    case "item.edit": { if (!id) return { ok: false, error: "Unknown item." }; const c = cleanFields(b.fields); if (!c.ok) return c; if (!Object.keys(c.fields).length) return { ok: false, error: "Nothing to change." }; return { ok: true, value: { op: "item.edit", id, fields: c.fields } }; }
    case "item.stage": if (!id || !oneOf(STAGES, b.to)) return { ok: false, error: "Unknown item or stage." }; return { ok: true, value: { op: "item.stage", id, to: b.to } };
    case "item.approve": if (!id) return { ok: false, error: "Unknown item." }; return { ok: true, value: { op: "item.approve", id, acknowledge: b.acknowledge === true } };
    case "item.regenerate": { const sec = (["hook", "caption", "script", "cta"] as const).find((x) => x === b.section); if (!id || !sec) return { ok: false, error: "Choose an item and a section." }; return { ok: true, value: { op: "item.regenerate", id, section: sec, note: txt(b.note, 300) || null } }; }
    case "item.reject": { const n = txt(b.note, 400); if (!id || !n) return { ok: false, error: "Say briefly why." }; return { ok: true, value: { op: "item.reject", id, note: n } }; }
    case "item.religious_approve": if (!id) return { ok: false, error: "Unknown item." }; return { ok: true, value: { op: "item.religious_approve", id } };
    case "item.batch_approve": if (!Array.isArray(b.ids) || b.ids.length < 1 || b.ids.length > 30 || !b.ids.every((x) => typeof x === "string" && UUID.test(x))) return { ok: false, error: "Choose up to 30 items." }; return { ok: true, value: { op: "item.batch_approve", ids: b.ids as string[] } };
    case "item.reschedule": if (!id || !validDay(b.publishOn)) return { ok: false, error: "Choose a valid date." }; return { ok: true, value: { op: "item.reschedule", id, publishOn: b.publishOn } };
    case "item.export": if (!id) return { ok: false, error: "Unknown item." }; return { ok: true, value: { op: "item.export", id } };
    case "item.manual_post": if (!id || !validDay(b.postedOn)) return { ok: false, error: "Say which day you posted it." }; return { ok: true, value: { op: "item.manual_post", id, postedOn: b.postedOn } };
    case "item.confirm_platform": { const r = txt(b.platformRef, 200); if (!id || !r) return { ok: false, error: "The platform's post id is required." }; return { ok: true, value: { op: "item.confirm_platform", id, platformRef: r } }; }
    case "settings.weights": {
      const n = Number(b.weeklyTarget); if (!Number.isInteger(n) || n < 1 || n > 14) return { ok: false, error: "Weekly target is 1 to 14." };
      const w = b.weights as Record<string, unknown> | null; if (!w || typeof w !== "object" || PILLARS.some((p) => !(Number(w[p]) >= 0 && Number(w[p]) <= 100))) return { ok: false, error: "Each weight is 0 to 100." };
      return { ok: true, value: { op: "settings.weights", weights: normaliseWeights(w), weeklyTarget: n } };
    }
    case "settings.ramadan": {
      const s = b.start === null || b.start === "" ? null : b.start; const e = b.eid === null || b.eid === "" ? null : b.eid;
      if ((s !== null && !validDay(s)) || (e !== null && !validDay(e))) return { ok: false, error: "Choose valid dates." };
      const note = txt(b.note, 400); if (note === undefined) return { ok: false, error: "That note is too long." };
      return { ok: true, value: { op: "settings.ramadan", start: s as string | null, eid: e as string | null, confirmed: b.confirmed === true, note } };
    }
  }
  return { ok: false, error: "Unknown action." };
}

// ─────────────────────────────────────────────────────────────────────────── platform versions and the export pack

/** Limits are configuration with a date they were last checked (docs/SOCIAL_INTEGRATIONS.md): the platforms change them. */
export const PLATFORM_LIMITS = { instagram: { caption: 2200, hashtags: 5, ratio: "9:16 (Reels) or 4:5 (carousel and photo)", checked: "2026-12-11" }, tiktok: { caption: 2200, hashtags: 5, ratio: "9:16", checked: "2026-12-11" } } as const;

export type PlatformVersion = { platform: "instagram" | "tiktok"; caption: string; hashtags: string[]; warnings: string[]; ratio: string };

/** The caption as it would be pasted on each platform, with warnings rather than silent truncation. */
export function platformVersions(i: Pick<Item, "platform" | "caption" | "hashtags" | "cta" | "format">): PlatformVersion[] {
  const targets = i.platform === "both" ? (["instagram", "tiktok"] as const) : ([i.platform] as const);
  return targets.map((platform) => {
    const lim = PLATFORM_LIMITS[platform]; const warnings: string[] = [];
    const tags = i.hashtags.map((h) => `#${h.replace(/^#/, "")}`);
    if (tags.length > lim.hashtags) warnings.push(`${tags.length} hashtags: this platform works best with ${lim.hashtags} or fewer (limits last checked ${lim.checked}).`);
    const caption = [i.caption ?? "", i.cta && !(i.caption ?? "").includes(i.cta) ? i.cta : "", tags.slice(0, lim.hashtags).join(" ")].filter(Boolean).join("\n\n");
    if (caption.length > lim.caption) warnings.push(`Caption is ${caption.length} characters; the limit is ${lim.caption}.`);
    if (!i.caption) warnings.push("No caption yet.");
    if (platform === "tiktok" && i.format === "carousel") warnings.push("TikTok photo posts are separate from video; check the format before posting.");
    return { platform, caption, hashtags: tags.slice(0, lim.hashtags), warnings, ratio: lim.ratio };
  });
}

/** Everything needed to post by hand, plus the honest statement that exporting is not publishing. */
export function exportManifest(i: Item & { title: string }, files: string[]) {
  return {
    title: i.title, stage: i.stage, publish_on: i.publish_on, status_note: "Exported for manual posting. This is not scheduled or published until you record it or a platform confirms it.",
    files, versions: platformVersions(i), disclosure: "If this features a gifted product or paid partnership, use the platform's paid-partnership or branded-content label and say so plainly.",
  };
}

export const eligibleForExport = (i: Pick<Item, "stage">) => ["approved", "scheduled"].includes(i.stage);
