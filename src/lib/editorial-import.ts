import { createHash } from "node:crypto";

/**
 * Editorial import (pure, tested). Accepts the weekly package prepared by the ChatGPT research project, as JSON or Markdown, normalises it onto the content queue model,
 * keeps every religious field exactly as supplied, and works out what would happen on import (new, unchanged, revised) without touching anything.
 * Rule: a change to any religious field (Arabic, translation, reference, translator, tafsir, grade) is a new revision and sends the item back to verification.
 */
export const PLATFORMS = ["whatsapp", "instagram", "tiktok", "youtube", "email"] as const;
export type Plat = (typeof PLATFORMS)[number];
export type Tafsir = { work: string; scholar?: string; url?: string; excerpt?: string };
export type EditorialItem = {
  id: string; date: string; time: string; platform: Plat; format: string; category: string; title: string; relevance: string; hook: string; graphicText: string; caption: string; whatsappMessage: string;
  arabic: string; translation: string; translator: string; reference: string; surahAr: string; tafsir: Tafsir | null; grade: string; grader: string; sources: string[]; claimTypes: string[];
  verificationStatus: string; visualDirection: string; productionInstructions: string; productPlacement: string; cta: string; hashtags: string[]; objective: string; permissions: string; dependencies: string; assets: string[];
};
export type Parsed = { package: { id: string; weekStart: string | null; generatedBy: string | null; notes: string | null }; items: Record<string, unknown>[] };

const STR = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const ARR = (v: unknown): string[] => (Array.isArray(v) ? v.map(STR).filter(Boolean) : typeof v === "string" ? v.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean) : []);
const ALIAS: Record<string, string> = { ukTime: "time", publishTime: "time", content_id: "id", contentId: "id", onScreenHook: "hook", exactText: "graphicText", graphic_text: "graphicText", whatsapp: "whatsappMessage", whatsapp_message: "whatsappMessage", ayah: "reference", ref: "reference", english: "translation", englishTranslation: "translation", translationAttribution: "translator", sourceUrls: "sources", urls: "sources", source: "sources", claims: "claimTypes", claim_types: "claimTypes", status: "verificationStatus", verification: "verificationStatus", visual: "visualDirection", production: "productionInstructions", product: "productPlacement", tags: "hashtags", goal: "objective", why: "relevance", type: "format", surah_ar: "surahAr" };

/** Markdown: "# Package: id", "weekStart: …", then one "## ID: …" block per item with "key: value" lines, "key: |" for multi-line text and "- item" lines for lists. */
export function parseMarkdown(text: string): Parsed {
  const blocks = text.replace(/\r/g, "").split(/^##\s+/m); const head = blocks.shift() ?? "";
  const pkg: Record<string, string> = {}; for (const l of head.split("\n")) { const m = /^(\w+):\s*(.*)$/.exec(l.trim()); if (m) pkg[m[1]] = m[2]; }
  const title = /^#\s*(?:Package:)?\s*(.+)$/m.exec(head)?.[1]?.trim();
  const items = blocks.map((b) => {
    const lines = b.split("\n"); const first = lines.shift() ?? ""; const o: Record<string, unknown> = {}; const id = /^(?:ID:\s*)?(\S.*)$/.exec(first.trim())?.[1]; if (id) o.id = id.replace(/^ID:\s*/i, "").trim();
    let key: string | null = null; let mode: "none" | "block" | "list" = "none"; let buf: string[] = [];
    const flush = () => { if (key) o[key] = mode === "list" ? buf : buf.join("\n").trim(); key = null; mode = "none"; buf = []; };
    for (const raw of lines) {
      const kv = /^([A-Za-z_][\w]*):\s*(.*)$/.exec(raw);
      if (kv && !/^\s/.test(raw)) { flush(); key = kv[1]; if (kv[2] === "|") { mode = "block"; } else if (kv[2] === "") { mode = "list"; } else { o[key] = kv[2].trim(); key = null; } continue; }
      if (key) { if (mode === "list") { const li = /^\s*-\s+(.*)$/.exec(raw); if (li) buf.push(li[1].trim()); } else buf.push(raw.replace(/^ {2}/, "")); }
    }
    flush(); return o;
  });
  return { package: { id: pkg.id || pkg.packageId || (title ?? "package").replace(/\s+/g, "-").toLowerCase().slice(0, 80), weekStart: pkg.weekStart || null, generatedBy: pkg.generatedBy || null, notes: pkg.notes || null }, items };
}
export function parsePackage(text: string): Parsed {
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    const j = JSON.parse(t) as Record<string, unknown> | Record<string, unknown>[]; const arr = Array.isArray(j) ? j : (j.items as Record<string, unknown>[]) ?? [];
    const p = (Array.isArray(j) ? {} : (j.package as Record<string, unknown>) ?? j) as Record<string, unknown>;
    return { package: { id: STR(p.id ?? p.packageId) || `package-${STR(p.weekStart) || "import"}`, weekStart: STR(p.weekStart) || null, generatedBy: STR(p.generatedBy) || null, notes: STR(p.notes) || null }, items: arr };
  }
  return parseMarkdown(t);
}

export function normalise(raw: Record<string, unknown>): EditorialItem {
  const o: Record<string, unknown> = {}; for (const [k, v] of Object.entries(raw)) o[ALIAS[k] ?? k] = v;
  const t = (o.tafsir && typeof o.tafsir === "object" ? o.tafsir : null) as Record<string, unknown> | null;
  const tafsirText = typeof o.tafsir === "string" ? STR(o.tafsir) : "";
  return {
    id: STR(o.id), date: STR(o.date), time: STR(o.time) || "09:00", platform: STR(o.platform).toLowerCase() as Plat, format: STR(o.format), category: STR(o.category), title: STR(o.title), relevance: STR(o.relevance), hook: STR(o.hook),
    graphicText: STR(o.graphicText), caption: STR(o.caption), whatsappMessage: STR(o.whatsappMessage), arabic: STR(o.arabic), translation: STR(o.translation), translator: STR(o.translator), reference: STR(o.reference), surahAr: STR(o.surahAr),
    tafsir: t ? { work: STR(t.work), scholar: STR(t.scholar) || undefined, url: STR(t.url) || undefined, excerpt: STR(t.excerpt) || undefined } : tafsirText ? { work: tafsirText } : null,
    grade: STR(o.grade), grader: STR(o.grader), sources: ARR(o.sources), claimTypes: ARR(o.claimTypes), verificationStatus: STR(o.verificationStatus), visualDirection: STR(o.visualDirection), productionInstructions: STR(o.productionInstructions),
    productPlacement: STR(o.productPlacement), cta: STR(o.cta), hashtags: ARR(o.hashtags), objective: STR(o.objective), permissions: STR(o.permissions), dependencies: STR(o.dependencies), assets: ARR(o.assets),
  };
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const isReligious = (i: EditorialItem) => Boolean(i.reference || i.arabic || i.translation || i.tafsir);
/** Everything that must never change silently. */
export const religiousHash = (i: EditorialItem) => sha(JSON.stringify([i.arabic, i.translation, i.translator, i.reference, i.surahAr, i.grade, i.grader, i.tafsir, [...i.sources].sort(), i.claimTypes]));
export const contentHash = (i: EditorialItem) => sha(JSON.stringify([i.date, i.time, i.platform, i.title, i.hook, i.graphicText, i.caption, i.whatsappMessage, i.cta, i.hashtags, i.visualDirection, i.productionInstructions, i.productPlacement]));
export const refKey = (ref: string) => { const m = /Sahih al-Bukhari (\d+)|Sahih Muslim (\d+)|Qur'an (\d+:\d+)|(\d+:\d+)/.exec(ref); return m ? (m[1] ? `B${m[1]}` : m[2] ? `M${m[2]}` : `Q${m[3] ?? m[4]}`) : null; };

export type Issue = { level: "error" | "missing" | "warning"; text: string };
export type History = { key: string; date: string; id: string; title: string }[];
export type Existing = Map<string, { revision: number; religious_hash: string; content_hash: string }>;
export type PlanRow = { item: EditorialItem; action: "new" | "unchanged" | "revised"; religiousChanged: boolean; revision: number; issues: Issue[]; religious: boolean; forcedVerification: "pending" | "needs_research" | null };

const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^[0-2]\d:[0-5]\d$/;
export function planImport(parsed: Parsed, existing: Existing, history: History): { rows: PlanRow[]; errors: number; missing: number; warnings: number } {
  const seen = new Set<string>(); const rows: PlanRow[] = [];
  for (const raw of parsed.items) {
    const item = normalise(raw); const issues: Issue[] = []; const religious = isReligious(item);
    if (!item.id) issues.push({ level: "error", text: "Missing id." }); else if (seen.has(item.id)) issues.push({ level: "error", text: `Duplicate id in this package: ${item.id}.` }); seen.add(item.id);
    if (!DATE.test(item.date)) issues.push({ level: "error", text: "Date must be YYYY-MM-DD." });
    if (!TIME.test(item.time)) issues.push({ level: "error", text: "Time must be HH:MM (UK)." });
    if (!PLATFORMS.includes(item.platform)) issues.push({ level: "error", text: `Platform must be one of ${PLATFORMS.join(", ")}.` });
    if (!item.title) issues.push({ level: "error", text: "Missing title." });
    if (!item.caption && !item.whatsappMessage && !item.graphicText) issues.push({ level: "missing", text: "No caption, WhatsApp message or graphic text." });
    let forced: PlanRow["forcedVerification"] = null;
    if (religious) {
      const need: [string, boolean][] = [["reference", !item.reference], ["source URL", !item.sources.length], ["translator or attribution", !!item.translation && !item.translator], ["claim types", !item.claimTypes.length], ["Arabic", !item.arabic && !!item.reference], ["English translation", !item.translation && !!item.reference], ["grade (hadith)", /Bukhari|Muslim|Tirmidhi|Abu Dawud|Nasa|Ibn Majah|Hadith/i.test(item.reference) && !item.grade]];
      for (const [what, bad] of need) if (bad) issues.push({ level: "missing", text: `Religious record incomplete: ${what}.` });
      if (/Qur'an|\d+:\d+/.test(item.reference) && !item.tafsir) issues.push({ level: "missing", text: "Qur'an item without tafsir consulted." });
      if (issues.some((x) => x.level === "missing" && /Religious record|tafsir/.test(x.text))) forced = "needs_research";
      if (/hasan|da'?if|weak/i.test(item.grade)) { issues.push({ level: "warning", text: `Grade "${item.grade}" is below the Sahih-only standard: it needs separate review.` }); forced = "needs_research"; }
      const k = refKey(item.reference);
      if (k) { const clash = history.find((h) => h.key === k && h.id !== item.id && DATE.test(item.date) && Math.abs((Date.parse(item.date) - Date.parse(h.date)) / 86_400_000) <= 90); if (clash) issues.push({ level: "warning", text: `${item.reference} was already used in "${clash.title}" on ${clash.date}. The 90-day rule needs a stated reason and a new angle.` }); }
    }
    const dup = history.find((h) => h.id !== item.id && h.date === item.date && h.title.toLowerCase() === item.title.toLowerCase()); if (dup) issues.push({ level: "warning", text: `Looks like a duplicate of ${dup.id} (same date and title).` });
    const ex = item.id ? existing.get(item.id) : undefined; const rh = religiousHash(item), ch = contentHash(item);
    const action: PlanRow["action"] = !ex ? "new" : ex.religious_hash === rh && ex.content_hash === ch ? "unchanged" : "revised";
    const religiousChanged = Boolean(ex && ex.religious_hash !== rh);
    if (religiousChanged) { issues.push({ level: "warning", text: "Religious text changed since the last import: this is a new revision and goes back to verification and approval." }); forced = forced ?? "pending"; }
    rows.push({ item, action, religiousChanged, revision: ex ? (action === "unchanged" ? ex.revision : ex.revision + 1) : 1, issues, religious, forcedVerification: forced });
  }
  const n = (l: Issue["level"]) => rows.reduce((a, r) => a + r.issues.filter((x) => x.level === l).length, 0);
  return { rows, errors: n("error"), missing: n("missing"), warnings: n("warning") };
}
