import { NextResponse } from "next/server";
import { withAdmin, audit, bad } from "@/lib/admin-route";
import { MARKETING, SERVICE_LIST, renderEmail, type TemplateKind } from "@/lib/campaign-emails";
import { cleanOverride, KIND_LABEL } from "@/lib/email-overrides";
import { deliver } from "@/lib/email";

const KINDS = Object.keys(KIND_LABEL) as TemplateKind[];
const SAMPLE = { firstName: "Amina", colour: "Charcoal grey", size: "M", product: "Moroccan Hooded Djellaba", collection: "Winter Collection", unsubscribeUrl: "https://yaqeencollective.com/preferences/sample", consent: true, link: "https://yaqeencollective.com/winter-drop" } as const;
// Sample prices appear only in the preview of the pre-order launch email, and only when the founder has activated them in Winter Drop; the preview marks them as sample data.
const SAMPLE_OFFER = { preorderPence: 4499, earlyAccessPence: 4999, standardPence: 5499, delivery: "Estimated delivery from 1 March 2027", colours: ["Black", "Grey", "Navy Blue"], sizes: ["S", "M", "L", "XL", "XXL"] };
const read = async (db: { from: (t: string) => any }) => ((await db.from("site_content").select("value").eq("key", "config.email_templates").maybeSingle()).data?.value ?? {}) as Record<string, Record<string, string>>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Email templates for the founder: list with saved copy, live preview of a draft, save, and test send to the founder's own address only. */
export async function GET(req: Request) {
  return withAdmin(req, async ({ db }) => {
    const saved = await read(db); const u = new URL(req.url); const kind = u.searchParams.get("kind") as TemplateKind | null;
    if (kind) {
      if (!KINDS.includes(kind)) return bad("Unknown template.");
      const draft = cleanOverride(Object.fromEntries([...u.searchParams].filter(([k]) => k !== "kind")));
      const o = draft.ok && Object.keys(draft.value).length ? draft.value : (saved[kind] ?? {});
      const r = renderEmail(kind, { ...SAMPLE, offer: kind === "preorder_launch" ? SAMPLE_OFFER : null, override: o });
      return NextResponse.json(r.ok ? { ok: true, subject: r.subject, preheader: r.preheader, html: r.html, text: r.text } : { ok: false, error: r.error });
    }
    return NextResponse.json({ templates: KINDS.map((k) => ({ kind: k, label: KIND_LABEL[k], audience: MARKETING.includes(k) ? "Approved marketing audience only" : SERVICE_LIST.includes(k) || k === "waitlist_confirmation" ? "People who asked for it" : "Order-related", saved: saved[k] ?? {} })) });
  });
}
export async function PUT(req: Request) {
  return withAdmin(req, async ({ db, userId }) => {
    const b = (await req.json().catch(() => null)) as { kind?: string; override?: unknown } | null;
    if (!b?.kind || !KINDS.includes(b.kind as TemplateKind)) return bad("Unknown template.");
    const c = cleanOverride(b.override); if (!c.ok) return bad(c.error);
    const all = await read(db); all[b.kind] = c.value;
    const { error } = await db.from("site_content").upsert({ key: "config.email_templates", value: all }, { onConflict: "key" });
    if (error) return bad("Could not save.", 500);
    await audit(db, userId, "emails.save", b.kind, { fields: Object.keys(c.value) });
    return NextResponse.json({ ok: true });
  });
}
export async function POST(req: Request) {
  return withAdmin(req, async ({ db, userId, email }) => {
    const b = (await req.json().catch(() => null)) as { kind?: string; override?: unknown } | null;
    if (!b?.kind || !KINDS.includes(b.kind as TemplateKind)) return bad("Unknown template.");
    if (!email) return bad("Your admin account has no email address to send the test to.");
    const c = cleanOverride(b.override ?? {}); if (!c.ok) return bad(c.error);
    const kind = b.kind as TemplateKind;
    const r = renderEmail(kind, { ...SAMPLE, offer: kind === "preorder_launch" ? SAMPLE_OFFER : null, override: c.value });
    if (!r.ok) return bad(r.error);
    const res = await deliver(db as never, "admin_test", { to: email, subject: `[TEST] ${r.subject}`, text: r.text, html: r.html }, { dedupeKey: `admin_test:${userId}:${kind}:${Date.now()}` });
    await audit(db, userId, "emails.test_send", kind, { sent: res.sent });
    return NextResponse.json({ ok: res.sent, status: res.status, reason: res.reason ?? null });
  });
}
