import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { deliver, emailConfigured } from "@/lib/email";
import { JUMUAH_EMAILS, renderJumuahEmail } from "@/lib/jumuah-email";
import { buildManifest, withStatus, type Status, type StatusRow } from "@/lib/content-queue";

async function soft<T>(q: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const r = await q; return r.error ? [] : r.data ?? []; }
const CATS = ["hooks", "islamic_education", "animation_2d", "animation_3d", "characters", "storytelling", "ai_prompts", "product_marketing", "brand", "website", "motion", "typography", "camera", "editing", "conversion", "uncategorised"];
const guessCategory = (url: string) => { const u = url.toLowerCase(); return /instagram\.com\/(reel|p)|tiktok\.com|youtube\.com\/shorts|youtu\.be/.test(u) ? "hooks" : /\.(png|jpe?g|webp)$/.test(u) ? "brand" : /^https?:/.test(u) ? "website" : "uncategorised"; };

/** Content delivery for the founder: what to post, with assets, captions and status. Prepared is never treated as published. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }: { db: AdminDb }) => {
    const now = new Date();
    const [rows, refs] = await Promise.all([
      soft<StatusRow>(db.from("content_status").select("item_id,status,published_url").limit(5000)),
      soft<Record<string, unknown>>(db.from("creative_references").select("id,url,category,title,note,important,created_at").order("created_at", { ascending: false }).limit(300)),
    ]);
    return NextResponse.json({ items: withStatus(buildManifest(), rows, now), references: refs, categories: CATS });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (b?.op === "set_status") {
      const id = typeof b.id === "string" ? b.id : ""; const status = b.status as Status;
      if (!buildManifest().some((i) => i.id === id)) return bad("Unknown content item.", 404);
      if (!["draft", "ready", "published", "skipped"].includes(status)) return bad("Unknown status.");
      const url = typeof b.url === "string" && /^https?:\/\//.test(b.url.trim()) ? b.url.trim().slice(0, 500) : null;
      const item = buildManifest().find((i) => i.id === id)!;
      if (status === "ready" && item.needsReligiousCheck && item.refs.some((r) => !r.verified)) return bad("A source on this item is not verified yet, so it cannot be marked ready.", 409);
      const { error } = await db.from("content_status").upsert({ item_id: id, status, published_url: status === "published" ? url : null, updated_by: userId, updated_at: new Date().toISOString() }, { onConflict: "item_id" });
      if (error) return bad("Could not save.", 500);
      await audit(db, userId, `content.${status}`, id, url ? { url } : {}); return NextResponse.json({ ok: true });
    }
    if (b?.op === "test_email") {
      const id = typeof b.id === "string" ? b.id : ""; const e = JUMUAH_EMAILS.find((x) => id === `jumuah-email-${x.date}`);
      if (!e) return bad("Unknown email.", 404);
      const to = process.env.FOUNDER_EMAIL || process.env.ADMIN_ALERT_EMAIL; if (!to || !emailConfigured()) return bad("Email is not configured here, so a test cannot be sent.", 409);
      const em = renderJumuahEmail(e, { firstName: "Friend", unsubscribeUrl: null });
      const r = await deliver(db as never, "jumuah_test", { to, subject: `[Test] ${em.subject}`, text: em.text, html: em.html }, { dedupeKey: `jumuah-test:${e.date}:${Date.now()}` });
      await audit(db, userId, "content.test_email", id); return r.sent ? NextResponse.json({ ok: true }) : bad("The test email could not be sent.", 502);
    }
    if (b?.op === "add_reference") {
      const url = typeof b.url === "string" ? b.url.trim().slice(0, 600) : ""; const note = typeof b.note === "string" ? b.note.trim().slice(0, 2000) : "";
      if (!url && !note) return bad("Paste a link or write a note.");
      if (url && !/^https?:\/\/\S+$/.test(url)) return bad("That link does not look right.");
      const category = typeof b.category === "string" && CATS.includes(b.category) ? b.category : url ? guessCategory(url) : "uncategorised";
      const { error } = await db.from("creative_references").insert({ url: url || null, category, title: typeof b.title === "string" ? b.title.slice(0, 160) : null, note: note || null, important: b.important === true, added_by: userId });
      if (error) return bad("Could not save.", 500); await audit(db, userId, "reference.add", url || "note"); return NextResponse.json({ ok: true });
    }
    return bad("Unknown operation.");
  });
}
