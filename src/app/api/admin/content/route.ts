import { NextResponse } from "next/server";
import { audit, bad, withAdmin, type AdminDb } from "@/lib/admin-route";
import { deliver, emailConfigured } from "@/lib/email";
import { JUMUAH_EMAILS, renderJumuahEmail } from "@/lib/jumuah-email";
import { buildManifest, withStatus, type Status, type StatusRow } from "@/lib/content-queue";
import { loadRows, rowsToQueue, VERIFICATION_LABEL } from "@/lib/editorial-store";
import { isReligious } from "@/lib/editorial-import";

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
    const imported = rowsToQueue(await loadRows(db));
    const views = withStatus([...buildManifest(), ...imported.items], [...rows.filter((r) => !(r.item_id in imported.workflow)), ...imported.statuses], now).map((v) => {
      const w = imported.workflow[v.id]; if (!w) return v;
      const blocked = w.religious && w.verification !== "verified" ? w.verificationLabel : w.creative !== "done" ? "Artwork not finished" : null; return { ...v, workflow: w, blocked };
    });
    const history = views.flatMap((v) => v.refs.map((r) => ({ ref: r.ref, arabic: r.arabic ?? "", date: v.date, id: v.id, title: v.title, platform: v.platform, status: v.status }))).sort((a, b) => b.date.localeCompare(a.date));
    return NextResponse.json({ items: views, references: refs, categories: CATS, history });
  });
}

export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }: { db: AdminDb; userId: string }) => {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (b?.op === "workflow") return workflow(db, userId, b);
    if (b?.op === "set_status") {
      const id = typeof b.id === "string" ? b.id : ""; const status = b.status as Status;
      const imp = await loadRows(db).then((r) => r.find((x) => x.item_id === id));
      if (imp) return importedStatus(db, userId, imp, status, typeof b.url === "string" ? b.url : "");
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
      // A test shows the email the way a named subscriber sees it: the founder's own first name if their address is on the list, otherwise a sample name.
      const { data: me } = await db.from("subscribers").select("first_name").eq("email", to.trim().toLowerCase()).maybeSingle();
      const em = renderJumuahEmail(e, { firstName: (me as { first_name?: string | null } | null)?.first_name || "Amina", unsubscribeUrl: null });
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

type Wf = Awaited<ReturnType<typeof loadRows>>[number];
const ENUM = { verification: Object.keys(VERIFICATION_LABEL), creative: ["not_started", "in_production", "done"], approval: ["pending", "approved", "revision_requested", "rejected"] };
const approvable = (r: Wf, nextCreative?: string) => { const rel = isReligious(r.payload); if (rel && r.verification !== "verified") return "Religious verification is not complete, so this cannot be approved yet."; if ((nextCreative ?? r.creative) !== "done") return "The artwork is not finished, so this cannot be approved yet."; return null; };

async function importedStatus(db: AdminDb, userId: string, r: Wf, status: Status, url: string) {
  const now = new Date().toISOString(); const patch: Record<string, unknown> = { updated_by: `admin:${userId}`, updated_at: now };
  if (status === "published") { patch.publishing = "published"; patch.published_url = /^https?:\/\//.test(url.trim()) ? url.trim().slice(0, 500) : null; if (r.approval !== "approved") return bad("Approve this item before marking it published.", 409); }
  else if (status === "skipped") patch.publishing = "skipped";
  else if (status === "ready") { const why = approvable(r); if (why) return bad(why, 409); patch.approval = "approved"; patch.publishing = "unpublished"; }
  else { patch.publishing = "unpublished"; }
  const { error } = await db.from("editorial_items").update(patch).eq("item_id", r.item_id); if (error) return bad("Could not save.", 500);
  await audit(db, userId, `editorial.${status}`, r.item_id); return NextResponse.json({ ok: true });
}

async function workflow(db: AdminDb, userId: string, b: Record<string, unknown>) {
  const id = typeof b.id === "string" ? b.id : ""; const r = (await loadRows(db)).find((x) => x.item_id === id); if (!r) return bad("Unknown imported item.", 404);
  const field = String(b.field ?? ""); const value = typeof b.value === "string" ? b.value : ""; const note = typeof b.note === "string" ? b.note.trim().slice(0, 2000) : "";
  const patch: Record<string, unknown> = { updated_by: `admin:${userId}`, updated_at: new Date().toISOString() };
  if (field === "schedule") {
    const date = typeof b.date === "string" ? b.date : "", time = typeof b.time === "string" ? b.time : r.scheduled_time ?? r.payload.time;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-2]\d:[0-5]\d$/.test(time)) return bad("Choose a valid date and time.");
    patch.scheduled_date = date; patch.scheduled_time = time;
  } else if (field === "verification") {
    if (!ENUM.verification.includes(value)) return bad("Unknown verification status.");
    const p = r.payload; if (value === "verified" && (!p.reference || !p.sources.length || (p.translation && !p.translator) || !p.claimTypes.length)) return bad("The religious record is incomplete (reference, source link, translator and claim types are required), so it cannot be marked verified.", 409);
    patch.verification = value; if (value !== "verified" && r.approval === "approved") patch.approval = "pending";
  } else if (field === "creative") {
    if (!ENUM.creative.includes(value)) return bad("Unknown creative status."); patch.creative = value; if (value !== "done" && r.approval === "approved") patch.approval = "pending";
  } else if (field === "approval") {
    if (!ENUM.approval.includes(value)) return bad("Unknown approval status.");
    if (value === "approved") { const why = approvable(r); if (why) return bad(why, 409); }
    if (value === "revision_requested" && !note) return bad("Say what needs to change.");
    patch.approval = value; patch.note = note || null;
  } else return bad("Unknown workflow field.");
  const { error } = await db.from("editorial_items").update(patch).eq("item_id", id); if (error) return bad("Could not save.", 500);
  await audit(db, userId, `editorial.${field}`, id, { value, note }); return NextResponse.json({ ok: true });
}
