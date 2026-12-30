"use client";

import { useEffect, useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";
import { Field, Stat, field } from "./ui";
import { parseLinks, type LinkItem, type LinkStat } from "@/lib/links";

type Data = { config: { links: LinkItem[] }; stats: Record<string, LinkStat>; views: { total: number; last7: number; bySource: Record<string, number> }; window: string; note: string };
const top = (o: Record<string, number>, n = 4) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(" · ") || "none yet";

/** Growth Hub > Links: edit, reorder, feature, hide and add the links on /links, and see taps by destination and traffic source. */
export function LinksManager({ token }: { token: string }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/links");
  const [links, setLinks] = useState<LinkItem[]>([]); const [msg, setMsg] = useState(""); const [dirty, setDirty] = useState(false);
  useEffect(() => { if (data) { setLinks(data.config.links); setDirty(false); } }, [data]);
  const edit = (i: number, patch: Partial<LinkItem>) => { setLinks((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : patch.featured ? { ...x, featured: false } : x))); setDirty(true); };
  const move = (i: number, d: -1 | 1) => { setLinks((l) => { const j = i + d; if (j < 0 || j >= l.length) return l; const c = [...l]; [c[i], c[j]] = [c[j], c[i]]; return c; }); setDirty(true); };
  const add = () => { setLinks((l) => [...l, { id: `link-${Date.now().toString(36).slice(-5)}`, label: "New link", sub: "", href: "/shop", featured: false, hidden: false }]); setDirty(true); };
  const save = async () => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/links", { method: "PUT", body: { config: { links } } }); setMsg(r.ok ? "Saved. The page updates within a minute." : r.data.error ?? "Could not save."); if (r.ok) reload(); };
  const reset = () => { setLinks(parseLinks(null).links); setDirty(true); };
  return (
    <section aria-label="Link in bio"><h2 className="t-sub">Link in bio</h2>
      <p className="mt-2 max-w-2xl text-meta text-silver">This is the page behind your Instagram and TikTok bio: <a className="underline underline-offset-4" href="/links" target="_blank" rel="noreferrer">yaqeencollective.com/links</a>. The featured link is the big white button. Use a path on this site (for example /winter-drop) or an https link. Give each place you share it its own source: yaqeencollective.com/links?source=instagram or ?source=tiktok.</p>
      <p role="status" className="mt-3 min-h-6 text-meta text-white">{msg}</p>
      <Async loading={loading} error={error} retry={reload}>
        {data && (
          <div className="grid gap-10">
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
              <Stat label={`Page views (${data.window.toLowerCase()})`} value={data.views.total} sub={`${data.views.last7} in 7 days`} />
              <Stat label="Views by source" value={Object.keys(data.views.bySource).length || "–"} sub={top(data.views.bySource)} />
            </div>
            <ul className="grid gap-4">
              {links.map((l, i) => { const s = data.stats[l.id]; return (
                <li key={l.id} className="border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-meta text-ash">{i + 1}</span><span className="text-ui text-white">{l.label}</span>{l.featured && <span className="text-fine text-gold">Featured</span>}{l.hidden && <span className="text-fine text-ash">Hidden</span>}
                    <span className="ml-auto flex gap-2">
                      <button type="button" className={btn("outline", "sm")} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                      <button type="button" className={btn("outline", "sm")} onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label="Move down">↓</button>
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Field label="Title"><input className={field} value={l.label} maxLength={40} onChange={(e) => edit(i, { label: e.target.value })} /></Field>
                    <Field label="Line under it"><input className={field} value={l.sub} maxLength={70} onChange={(e) => edit(i, { sub: e.target.value })} /></Field>
                    <Field label="Where it goes"><input className={field} value={l.href} onChange={(e) => edit(i, { href: e.target.value })} autoCapitalize="none" /></Field>
                    <Field label="Short id (used in tracking)"><input className={field} value={l.id} maxLength={30} onChange={(e) => edit(i, { id: e.target.value.toLowerCase() })} autoCapitalize="none" /></Field>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button type="button" className={btn(l.featured ? "primary" : "outline", "sm")} onClick={() => edit(i, { featured: !l.featured })}>{l.featured ? "Featured" : "Make featured"}</button>
                    <button type="button" className={btn("outline", "sm")} onClick={() => edit(i, { hidden: !l.hidden })}>{l.hidden ? "Show" : "Hide"}</button>
                    <button type="button" className={btn("outline", "sm")} onClick={() => { setLinks((x) => x.filter((_, k) => k !== i)); setDirty(true); }}>Remove</button>
                  </div>
                  <p className="mt-3 text-fine text-ash">{s ? `${s.clicks} taps (${s.last7} in 7 days, ${s.last30} in 30). By source: ${top(s.bySource)}.` : "No taps recorded yet (a new or renamed link starts at zero)."}</p>
                </li>); })}
            </ul>
            <div className="flex flex-wrap gap-3">
              <button type="button" className={btn("primary", "md")} onClick={save} disabled={!dirty}>Save changes</button>
              <button type="button" className={btn("outline", "md")} onClick={add} disabled={links.length >= 12}>Add a link</button>
              <button type="button" className={btn("outline", "md")} onClick={reset}>Back to the three launch links</button>
            </div>
            <p className="max-w-2xl text-fine text-ash">{data.note} Giveaway entry is separate from the email list: the giveaway link opens the entry steps, and joining the list is its own step.</p>
          </div>
        )}
      </Async>
    </section>
  );
}
