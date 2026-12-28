"use client";
import { useEffect, useRef, useState } from "react";
import { btn } from "../ui/button";
import { AdminScreen, Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, field } from "./ui";

type T = { kind: string; label: string; audience: string; saved: Record<string, string> };
type Preview = { ok: boolean; subject?: string; preheader?: string; html?: string; error?: string };
const FIELDS: [string, string, "line" | "area"][] = [["subject", "Subject line", "line"], ["preheader", "Preview text (must differ from the subject)", "line"], ["headline", "Headline", "line"], ["greeting", "Greeting (leave empty for the default)", "line"], ["body", "Main copy (one paragraph per line)", "area"], ["ctaLabel", "Button text", "line"], ["ctaHref", "Button destination (a yaqeencollective.com address or a /path)", "line"], ["heroSrc", "Photograph (a /media/... path)", "line"], ["footerNote", "Footer note", "line"]];

function Editor({ token, t }: { token: string; t: T }) {
  const [v, setV] = useState<Record<string, string>>(t.saved); const [msg, setMsg] = useState(""); const [mobile, setMobile] = useState(true); const [pv, setPv] = useState<Preview | null>(null); const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const q = new URLSearchParams({ kind: t.kind, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x)) });
      const r = await adminFetch<Preview>(token, `/api/admin/emails?${q}`); setPv(r.ok ? (r.data as Preview) : { ok: false, error: r.data.error ?? "Preview failed." });
    }, 350);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [v, t.kind, token]);
  const act = async (method: "PUT" | "POST", ok: string) => { setMsg("Working…"); const r = await adminFetch<{ ok?: boolean; reason?: string }>(token, "/api/admin/emails", { method, body: { kind: t.kind, override: v } }); setMsg(r.ok && (r.data as { ok?: boolean }).ok !== false ? ok : (r.data as { reason?: string; error?: string }).reason ?? r.data.error ?? "That did not work."); };
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="grid content-start gap-4">
        <p className="text-meta text-silver">Audience: {t.audience}. The footer, privacy link, unsubscribe link and any order details are always included and cannot be removed here.</p>
        {FIELDS.map(([k, label, kind]) => <Field key={k} label={label}>{kind === "area" ? <textarea rows={5} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={`${field} h-auto py-2`} /> : <input value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={field} />}</Field>)}
        <div className="flex flex-wrap gap-3"><button type="button" onClick={() => void act("PUT", "Saved. New emails use this copy.")} className={btn("primary", "md")}>Save</button><button type="button" onClick={() => void act("POST", "Test sent to your own address.")} className={btn("outline", "md")}>Send test to me</button><button type="button" onClick={() => setV({})} className={btn("outline", "md")}>Clear changes</button></div>
        <p role="status" className="text-meta text-silver">{msg}</p>
      </div>
      <div>
        <div className="flex items-center gap-3"><button type="button" aria-pressed={mobile} onClick={() => setMobile(true)} className={btn(mobile ? "primary" : "outline", "sm")}>Mobile</button><button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)} className={btn(!mobile ? "primary" : "outline", "sm")}>Desktop</button></div>
        {pv?.ok ? <><p className="mt-4 text-row text-white">{pv.subject}</p><p className="text-meta text-silver">{pv.preheader}</p>
          <iframe title="Email preview" sandbox="" srcDoc={pv.html} style={{ width: mobile ? 390 : 640, maxWidth: "100%", height: 900 }} className="mt-4 border border-line bg-white" /></> : <p className="mt-6 text-meta text-white">{pv?.error ?? "Loading preview…"}</p>}
        <p className="mt-3 text-fine text-ash">Preview uses sample details (Amina, Grey, M) and, for the pre-order launch, sample prices. A real send uses only prices you have activated in Winter Drop.</p>
      </div>
    </div>
  );
}
function Inner({ token }: { token: string }) {
  const { data, error, loading } = useAdminGet<{ templates: T[] }>(token, "/api/admin/emails"); const [k, setK] = useState("waitlist_confirmation");
  const t = data?.templates.find((x) => x.kind === k);
  return (<Async loading={loading} error={error}>
    <label className="grid max-w-md gap-1.5 text-meta text-silver">Email<select value={k} onChange={(e) => setK(e.target.value)} className={field}>{data?.templates.map((x) => <option key={x.kind} value={x.kind}>{x.label}</option>)}</select></label>
    {t && <Editor key={t.kind} token={token} t={t} />}
  </Async>);
}
export function EmailsApp({ configured }: { configured: boolean }) { return <AdminScreen configured={configured}>{(token) => <Inner token={token} />}</AdminScreen>; }
