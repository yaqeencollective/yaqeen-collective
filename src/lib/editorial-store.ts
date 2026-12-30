import "server-only";
import type { EditorialItem, PlanRow, Parsed } from "./editorial-import";
import { refKey, religiousHash, contentHash, isReligious } from "./editorial-import";
import type { Item, StatusRow } from "./content-queue";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
export type Row = { item_id: string; package_id: string | null; revision: number; payload: EditorialItem; religious_hash: string; content_hash: string; verification: string; creative: string; approval: string; publishing: string; note: string | null; scheduled_date: string | null; scheduled_time: string | null; published_url: string | null };
export const VERIFICATION_LABEL: Record<string, string> = { pending: "Verification pending", verified: "Verified against cited sources (founder reviewed)", needs_research: "Requires further religious research", needs_scholar: "Requires qualified scholarly review", needs_fact_check: "Requires factual confirmation", needs_permission: "Requires copyright or sharing permission", rejected: "Rejected" };

export async function loadRows(db: Db): Promise<Row[]> { const { data, error } = await db.from("editorial_items").select("*").limit(3000); return error ? [] : (data ?? []); }

/** Imported items in the shape the content queue already uses, plus the synthetic status rows that carry the four separate workflow states. */
export function rowsToQueue(rows: Row[]): { items: Item[]; statuses: StatusRow[]; workflow: Record<string, { verification: string; creative: string; approval: string; publishing: string; revision: number; note: string | null; religious: boolean; verificationLabel: string; brief: { visualDirection: string; productionInstructions: string; productPlacement: string; graphicText: string; permissions: string; dependencies: string; relevance: string } }> } {
  const items: Item[] = [], statuses: StatusRow[] = [], workflow: Record<string, never> = {} as never;
  for (const r of rows) {
    const p = r.payload; const religious = isReligious(p); const ok = !religious || r.verification === "verified";
    const status = r.publishing === "published" ? "published" : r.publishing === "skipped" ? "skipped" : r.approval === "approved" && ok && r.creative === "done" ? "ready" : "draft";
    const text = p.platform === "whatsapp" ? p.whatsappMessage || p.caption : p.caption || p.whatsappMessage || p.graphicText;
    const urls = [...p.sources, ...(p.tafsir?.url ? [p.tafsir.url] : [])];
    items.push({
      id: r.item_id, platform: p.platform, kind: [p.format, p.category].filter(Boolean).join(" · ") || "Imported", date: r.scheduled_date ?? p.date, time: r.scheduled_time ?? p.time, title: p.title, hook: p.hook || null,
      caption: text, hashtags: p.hashtags, cta: p.cta || null, assets: p.assets.map((s, i) => ({ src: s, label: `Asset ${i + 1}` })), link: null, objective: p.objective || p.relevance || null,
      refs: religious ? [{ ref: p.reference || "Reference missing", arabic: p.arabic || undefined, verified: r.verification === "verified", grade: [p.grade, p.grader && `graded by ${p.grader}`].filter(Boolean).join(", ") || undefined, urls, translator: p.translator || undefined, consulted: undefined, note: [p.translation && `Translation: ${p.translation}`, p.relevance].filter(Boolean).join("\n\n") || undefined, surahAr: p.surahAr || undefined, tafsir: p.tafsir ? { work: p.tafsir.work, scholar: p.tafsir.scholar ?? "", url: p.tafsir.url ?? "", excerpt: p.tafsir.excerpt ?? "" } : undefined, claims: p.claimTypes, checkStatus: VERIFICATION_LABEL[r.verification] }] : [],
      defaultStatus: "draft", needsReligiousCheck: religious,
    });
    statuses.push({ item_id: r.item_id, status, published_url: r.published_url });
    (workflow as Record<string, unknown>)[r.item_id] = { verification: r.verification, creative: r.creative, approval: r.approval, publishing: r.publishing, revision: r.revision, note: r.note, religious, verificationLabel: VERIFICATION_LABEL[r.verification], brief: { visualDirection: p.visualDirection, productionInstructions: p.productionInstructions, productPlacement: p.productPlacement, graphicText: p.graphicText, permissions: p.permissions, dependencies: p.dependencies, relevance: p.relevance } };
  }
  return { items, statuses, workflow: workflow as never };
}

/** Every Qur'an and hadith reference already imported, for the 90-day check. */
export function historyOf(rows: Row[]) { return rows.flatMap((r) => { const k = refKey(r.payload.reference); return k ? [{ key: k, date: r.scheduled_date ?? r.payload.date, id: r.item_id, title: r.payload.title }] : []; }); }
export const existingOf = (rows: Row[]) => new Map(rows.map((r) => [r.item_id, { revision: r.revision, religious_hash: r.religious_hash, content_hash: r.content_hash }]));

export async function commit(db: Db, userId: string, parsed: Parsed, rows: PlanRow[], rawHash: string) {
  const pkg = parsed.package; const prow = { id: pkg.id, week_start: pkg.weekStart, generated_by: pkg.generatedBy, notes: pkg.notes, item_count: rows.length, raw_hash: rawHash, imported_by: `admin:${userId}` };
  const ins = await db.from("editorial_packages").insert(prow); if (ins.error) await db.from("editorial_packages").update({ item_count: rows.length, raw_hash: rawHash, notes: pkg.notes }).eq("id", pkg.id);
  let added = 0, revised = 0, unchanged = 0, backToVerification = 0;
  for (const r of rows) {
    const it = r.item; const rh = religiousHash(it), ch = contentHash(it);
    if (r.action === "unchanged") { unchanged++; continue; }
    if (r.action === "new") {
      const verification = r.forcedVerification ?? "pending"; const { error } = await db.from("editorial_items").insert({ item_id: it.id, package_id: pkg.id, revision: 1, payload: it, religious_hash: rh, content_hash: ch, verification, creative: it.assets.length ? "done" : "not_started", approval: "pending", publishing: "unpublished", updated_by: `admin:${userId}` });
      if (!error) { added++; await db.from("editorial_item_revisions").insert({ item_id: it.id, revision: 1, payload: it, religious_changed: false, changed_by: `admin:${userId}` }); }
    } else {
      const patch: Record<string, unknown> = { package_id: pkg.id, revision: r.revision, payload: it, religious_hash: rh, content_hash: ch, approval: "pending", updated_by: `admin:${userId}`, updated_at: new Date().toISOString() };
      if (r.religiousChanged || r.forcedVerification) { patch.verification = r.forcedVerification ?? "pending"; backToVerification++; }
      const { error } = await db.from("editorial_items").update(patch).eq("item_id", it.id);
      if (!error) { revised++; await db.from("editorial_item_revisions").insert({ item_id: it.id, revision: r.revision, payload: it, religious_changed: r.religiousChanged, changed_by: `admin:${userId}` }); }
    }
  }
  return { added, revised, unchanged, backToVerification };
}
