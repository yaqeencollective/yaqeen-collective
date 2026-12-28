"use client";
import { useEffect, useRef, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";

type Ov = Record<string, string>;
type T = { kind: string; label: string; audience: string; published: Ov; draft: Ov | null; history: { at: string; override: Ov }[] };
type List = { templates: T[]; colours: string[]; sizes: string[]; testMailbox: string };
type Preview = { ok: boolean; subject?: string; preheader?: string; html?: string; error?: string };
const FIELDS: [string, string, "line" | "area"][] = [["subject", "Subject line", "line"], ["preheader", "Preview text (must differ from the subject)", "line"], ["headline", "Headline", "line"], ["greeting", "Greeting (empty keeps the default)", "line"], ["body", "Main copy (one paragraph per line)", "area"], ["ctaLabel", "Button text", "line"], ["ctaHref", "Button destination (a yaqeencollective.com address or a /path)", "line"], ["heroSrc", "Photograph (a /media/... path)", "line"], ["footerNote", "Footer note", "line"]];
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Editor({ token, t, colours, sizes, mailbox, reload }: { token: string; t: T; colours: string[]; sizes: string[]; mailbox: string; reload: () => void }) {
  const [v, setV] = useState<Ov>(t.draft ?? t.published); const [msg, setMsg] = useState(""); const [mobile, setMobile] = useState(true); const [pv, setPv] = useState<Preview | null>(null);
  const [colour, setColour] = useState("Charcoal grey"); const [size, setSize] = useState("M"); const [named, setNamed] = useState(true); const [variant, setVariant] = useState("C");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctx = { colour, size, variant, ...(named ? {} : { name: "none" }) };
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const q = new URLSearchParams({ kind: t.kind, ...ctx, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) });
      const r = await adminFetch<Preview>(token, `/api/admin/emails?${q}`); setPv(r.ok ? (r.data as Preview) : { ok: false, error: r.data.error ?? "Preview failed." });
    }, 350);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, t.kind, token, colour, size, named, variant]);
  const put = async (body: object, ok: string) => { setMsg("Working…"); const r = await adminFetch<{ ok?: boolean }>(token, "/api/admin/emails", { method: "PUT", body: { kind: t.kind, ...body } }); setMsg(r.ok ? ok : r.data.error ?? "That did not work."); if (r.ok) reload(); };
  const test = async () => { setMsg("Sending…"); const r = await adminFetch<{ ok?: boolean; reason?: string }>(token, "/api/admin/emails", { method: "POST", body: { kind: t.kind, override: v, ...ctx } }); setMsg(r.ok && (r.data as { ok?: boolean }).ok ? "Test sent to your designated test mailbox." : (r.data as { reason?: string }).reason ?? r.data.error ?? "That did not work."); };
  const sel = "h-11 rounded border border-line-strong bg-transparent px-3 text-[15px] text-white";
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="grid content-start gap-4">
        <p className="text-meta text-silver">Audience: {t.audience}. The footer, privacy link, unsubscribe link and any order details always stay and cannot be removed here. Test emails go only to your designated test mailbox ({mailbox}).</p>
        {FIELDS.map(([k, label, kind]) => <Field key={k} label={label}>{kind === "area" ? <textarea rows={5} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={`${field} h-auto py-2`} /> : <input value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={field} />}</Field>)}
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => void put({ action: "draft", override: v }, "Draft saved. Customers still get the published version.")} className={btn("outline", "md")}>Save draft</button>
          <button type="button" onClick={() => void put({ action: "publish", override: v }, "Published. New emails use this copy.")} className={btn("primary", "md")}>Publish</button>
          <button type="button" onClick={() => void test()} className={btn("outline", "md")}>Send test to my mailbox</button>
          <button type="button" onClick={() => setV(t.published)} className={btn("outline", "md")}>Reset to published</button>
        </div>
        <p role="status" className="text-meta text-silver">{msg}</p>
        {t.history.length > 0 && <div className="border-t border-line pt-4"><p className="text-meta text-white">Earlier published versions</p><ul className="mt-2 grid gap-2">{t.history.map((h, i) => <li key={h.at + i} className="flex items-center justify-between gap-3 text-meta text-silver"><span>{when(h.at)}{h.override.subject ? `: ${h.override.subject}` : ""}</span><button type="button" onClick={() => void put({ action: "restore", index: i }, "Restored.")} className={btn("outline", "sm")}>Restore</button></li>)}</ul></div>}
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)} className={btn(mobile ? "primary" : "outline", "sm")}>Mobile</button><button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)} className={btn(!mobile ? "primary" : "outline", "sm")}>Desktop</button>
          <select aria-label="Colour" value={colour} onChange={(e) => setColour(e.target.value)} className={sel}>{colours.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          <select aria-label="Size" value={size} onChange={(e) => setSize(e.target.value)} className={sel}>{sizes.map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Layout" value={variant} onChange={(e) => setVariant(e.target.value)} className={sel}><option value="B">Layout B</option><option value="C">Layout C (gold headline)</option><option value="D">Layout D (editorial)</option></select>
          <label className="flex items-center gap-2 text-meta text-silver"><input type="checkbox" checked={!named} onChange={(e) => setNamed(!e.target.checked)} />No first name</label>
        </div>
        {pv?.ok ? <><p className="mt-4 text-row text-white">{pv.subject}</p><p className="text-meta text-silver">{pv.preheader}</p>
          <iframe title="Email preview" sandbox="" srcDoc={pv.html} style={{ width: mobile ? 390 : 640, maxWidth: "100%", height: 1000 }} className="mt-4 border border-line bg-black" /></> : <p className="mt-6 text-meta text-white">{pv?.error ?? "Loading preview…"}</p>}
        <p className="mt-3 text-fine text-ash">Preview uses sample details and, for the pre-order launch, sample prices. A real send uses only prices you have activated in Winter Drop.</p>
      </div>
    </div>
  );
}
function Inner({ token }: { token: string }) {
  const { data, error, loading, reload } = useAdminGet<List>(token, "/api/admin/emails");
  const [k, setK] = useState("waitlist_confirmation"); const t = data?.templates.find((x) => x.kind === k);
  return (<Async loading={loading} error={error}>
    <label className="grid max-w-md gap-1.5 text-meta text-silver">Email<select value={k} onChange={(e) => setK(e.target.value)} className={field}>{data?.templates.map((x) => <option key={x.kind} value={x.kind}>{x.label}{x.draft ? " (draft saved)" : ""}</option>)}</select></label>
    {t && data && <Editor key={t.kind + JSON.stringify(t.published) + JSON.stringify(t.draft)} token={token} t={t} colours={data.colours} sizes={data.sizes} mailbox={data.testMailbox === "set" ? "set" : "not set: tests are disabled"} reload={reload} />}
  </Async>);
}
export function EmailsApp({ configured }: { configured: boolean }) { return <AdminScreen configured={configured}>{(token) => <Inner token={token} />}</AdminScreen>; }
