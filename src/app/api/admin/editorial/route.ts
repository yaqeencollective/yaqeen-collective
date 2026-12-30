import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { parsePackage, planImport, type History } from "@/lib/editorial-import";
import { buildManifest } from "@/lib/content-queue";
import { commit, existingOf, historyOf, loadRows } from "@/lib/editorial-store";
import { sendWeeklyBriefing } from "@/lib/daily-briefing";

/** Import Weekly Content: paste or upload the ChatGPT package (JSON or Markdown). `preview` changes nothing; `commit` imports it, keeps revisions and never auto-approves anything. */
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as { op?: string; text?: string } | null;
    const text = typeof b?.text === "string" ? b.text : ""; if (!text.trim() || text.length > 600_000) return bad("Paste or upload a package (up to 600 KB).");
    let parsed; try { parsed = parsePackage(text); } catch { return bad("That does not parse as JSON or Markdown. Check the format in docs/EDITORIAL_IMPORT.md."); }
    if (!parsed.items.length) return bad("No items found in the package.");
    const rows = await loadRows(db);
    const history: History = [...historyOf(rows), ...buildManifest().flatMap((i) => i.refs.flatMap((r) => { const m = /Sahih al-Bukhari (\d+)|Qur'an (\d+:\d+)/.exec(r.ref); return m ? [{ key: m[1] ? `B${m[1]}` : `Q${m[2]}`, date: i.date, id: i.id, title: i.title }] : []; }))];
    const plan = planImport(parsed, existingOf(rows), history);
    const summary = { package: parsed.package, errors: plan.errors, missing: plan.missing, warnings: plan.warnings, items: plan.rows.map((r) => ({ id: r.item.id, title: r.item.title, platform: r.item.platform, date: r.item.date, time: r.item.time, action: r.action, revision: r.revision, religious: r.religious, religiousChanged: r.religiousChanged, issues: r.issues })) };
    if (b?.op !== "commit") return NextResponse.json({ ok: true, preview: true, ...summary });
    if (plan.errors) return bad("Fix the errors first. Nothing was imported.", 422);
    const result = await commit(db, userId, parsed, plan.rows, createHash("sha256").update(text).digest("hex"));
    await audit(db, userId, "editorial.import", parsed.package.id, result);
    let emailed = false; try { emailed = (await sendWeeklyBriefing(db, parsed.package.id, plan.rows.map((r) => ({ platform: r.item.platform, date: r.item.date, title: r.item.title, religious: r.religious, issues: r.issues.length })))).sent; } catch { /* the import already succeeded */ }
    return NextResponse.json({ ok: true, ...summary, result, emailed });
  });
}
