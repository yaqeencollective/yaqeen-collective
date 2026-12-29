import { NextResponse } from "next/server";
import { withAdmin, audit, bad } from "@/lib/admin-route";
import { MARKETING, SERVICE_LIST, renderEmail, type TemplateKind } from "@/lib/campaign-emails";
import { cleanOverride, KIND_LABEL } from "@/lib/email-overrides";
import { entryOf, publish, restore, saveDraft } from "@/lib/email-store";
import { deliver } from "@/lib/email";

const KINDS = Object.keys(KIND_LABEL) as TemplateKind[];
const COLOURS = ["Black", "Charcoal grey", "Navy"]; const SIZES = ["S", "M", "L", "XL", "XXL"];
// Sample prices appear only in the preview and test of the pre-order launch email, and only as sample data. A real send uses only prices activated in Winter Drop.
const SAMPLE_OFFER = { preorderPence: 4999, earlyAccessPence: null, standardPence: 5999, delivery: "Estimated delivery from 1 March 2027", colours: ["Black", "Grey", "Navy Blue"], sizes: SIZES };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const readStore = async (db: { from: (t: string) => any }) => ((await db.from("site_content").select("value").eq("key", "config.email_templates").maybeSingle()).data?.value ?? {}) as Record<string, unknown>;
/** Test emails go ONLY to the designated test mailbox (TEST_CONTACT_EMAILS, first address), never to a customer. */
const testMailbox = () => (process.env.TEST_CONTACT_EMAILS ?? "").split(",").map((x) => x.trim()).filter(Boolean)[0] ?? null;

function sampleCtx(kind: TemplateKind, q: { colour?: string; size?: string; name?: string; variant?: string }) {
  const named = q.name !== "none";
  return { firstName: named ? "Amina" : null, colour: q.colour || "Charcoal grey", size: q.size || "M", product: "Moroccan Hooded Djellaba", collection: "Winter Collection", unsubscribeUrl: "https://yaqeencollective.com/preferences/sample", consent: true, link: "https://yaqeencollective.com/winter-drop",
    variant: (["B", "C", "D"] as const).find((x) => x === q.variant), offer: kind === "preorder_launch" ? SAMPLE_OFFER : null, offerVerified: kind === "early_access_invitation" || undefined };
}
const KINDSET = new Set<string>(KINDS);

export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const store = await readStore(db); const u = new URL(req.url); const kind = u.searchParams.get("kind");
    if (kind) {
      if (!KINDSET.has(kind)) return bad("Unknown template.");
      const e = entryOf(store, kind); const which = u.searchParams.get("which");
      const q = Object.fromEntries(u.searchParams);
      const edit = cleanOverride(Object.fromEntries(Object.entries(q).filter(([k]) => ["subject", "preheader", "headline", "greeting", "body", "ctaLabel", "ctaHref", "footerNote", "heroSrc"].includes(k))));
      const o = edit.ok && Object.keys(edit.value).length ? edit.value : which === "draft" && e.draft ? e.draft : e.published;
      const r = renderEmail(kind as TemplateKind, { ...sampleCtx(kind as TemplateKind, q), override: o });
      return NextResponse.json(r.ok ? { ok: true, subject: r.subject, preheader: r.preheader, html: r.html, text: r.text } : { ok: false, error: r.error });
    }
    return NextResponse.json({ colours: COLOURS, sizes: SIZES, testMailbox: testMailbox() ? "set" : "not set", templates: KINDS.map((k) => { const e = entryOf(store, k); return { kind: k, label: KIND_LABEL[k], audience: MARKETING.includes(k) ? "Approved marketing audience only" : SERVICE_LIST.includes(k) || k === "waitlist_confirmation" ? "People who asked for it" : "Order-related", published: e.published, draft: e.draft ?? null, history: e.history.map((h) => ({ at: h.at, override: h.override })) }; }) });
  });
}
/** Save a draft, publish, or restore an earlier published version. Every change is audited. */
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { kind?: string; action?: string; override?: unknown; index?: number } | null;
    if (!b?.kind || !KINDSET.has(b.kind)) return bad("Unknown template.");
    const store = await readStore(db); const e = entryOf(store, b.kind); const at = new Date().toISOString(); let next;
    if (b.action === "restore") { next = restore(e, Number(b.index), at); if (!next) return bad("That version no longer exists."); }
    else {
      const c = cleanOverride(b.override); if (!c.ok) return bad(c.error);
      if (b.action === "publish") { const t = renderEmail(b.kind as TemplateKind, { ...sampleCtx(b.kind as TemplateKind, {}), override: c.value }); if (!t.ok) return bad(t.error); next = publish(e, c.value, at); }
      else next = saveDraft(e, c.value);
    }
    const { error } = await db.from("site_content").upsert({ key: "config.email_templates", value: { ...store, [b.kind]: next } }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, `emails.${b.action ?? "draft"}`, b.kind, { fields: Object.keys((next as { published: object }).published) });
    return NextResponse.json({ ok: true });
  });
}
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { kind?: string; override?: unknown; colour?: string; size?: string; name?: string; variant?: string } | null;
    if (!b?.kind || !KINDSET.has(b.kind)) return bad("Unknown template.");
    const to = testMailbox(); if (!to) return bad("No test mailbox is configured (TEST_CONTACT_EMAILS), so no test can be sent.");
    const c = cleanOverride(b.override ?? {}); if (!c.ok) return bad(c.error);
    const r = renderEmail(b.kind as TemplateKind, { ...sampleCtx(b.kind as TemplateKind, b), override: c.value });
    if (!r.ok) return bad(r.error);
    const res = await deliver(db as never, "admin_test", { to, subject: `[TEST] ${r.subject}`, text: r.text, html: r.html }, { dedupeKey: `admin_test:${userId}:${b.kind}:${Date.now()}` });
    await audit(db, userId, "emails.test_send", b.kind, { sent: res.sent });
    return NextResponse.json({ ok: res.sent, status: res.status, reason: res.reason ?? null });
  });
}
