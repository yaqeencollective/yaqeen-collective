"use client";

import Link from "next/link";
import { useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";
import { adminFetch } from "./api";

type Card = { key: string; title: string; headline: string; detail?: string; tone?: "warn"; next?: { label: string; href: string } };
type Piece = { id: string; title: string; platform: string; time: string; stage: string; status: string; asset: string | null; assets?: string[]; caption: string; published: boolean };
type Data = { generatedAt: string; today?: Piece[]; tomorrow?: Piece[]; priorities: Card[]; cards: Card[]; dependencies: Card[]; outcomes: { at: string; what: string; subject: string | null }[] };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });


function Piece({ p, go, token, reload }: { p: Piece; go: (tab: string) => void; token: string; reload: () => void }) {
  const [msg, setMsg] = useState("");
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };
  const copy = async () => { try { await navigator.clipboard.writeText(p.caption); flash("Caption copied"); } catch { flash("Could not copy"); } };
  const set = async (status: "ready" | "published") => { setMsg("Saving…"); const r = await adminFetch(token, "/api/admin/content", { method: "POST", body: { op: "set_status", id: p.id, status } }); if (r.ok) { flash(status === "ready" ? "Approved" : "Marked as posted"); reload(); } else flash(r.data.error ?? "Could not save"); };
  const imgs = (p.assets?.length ? p.assets : p.asset ? [p.asset] : []).filter((a) => /\.(png|jpe?g|webp)$/i.test(a));
  return (
    <li className="border-b border-line py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1" style={{ minWidth: "12rem" }}>
          <p className="text-fine uppercase tracking-[0.2em] text-ash">{p.time} · {p.platform}</p>
          <p className="mt-1 text-row text-white">{p.title}</p>
          <p className={`mt-1 text-meta ${p.published ? "text-ash" : "text-silver"}`}>{p.stage}{msg ? ` · ${msg}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.status === "draft" && <button className={btn("primary", "md")} onClick={() => set("ready")}>Approve</button>}
          <button className={btn("outline", "md")} onClick={copy}>Copy caption</button>
          {!p.published && p.status === "ready" && <button className={btn("primary", "md")} onClick={() => set("published")}>Mark as posted</button>}
          <button className={btn("outline", "md")} onClick={() => { window.history.replaceState(null, "", `/admin/growth?content=${encodeURIComponent(p.id)}#content`); go("content"); }}>Open</button>
        </div>
      </div>
      {imgs.length > 0 && (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {imgs.map((src, i) => (
            <a key={src} href={src} download className="group shrink-0" aria-label={`Download image ${i + 1} of ${imgs.length}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-28 w-[5.6rem] object-cover" loading="lazy" />
              <span className="mt-1 block text-fine text-silver group-hover:text-white">{imgs.length > 1 ? `Save ${i + 1}` : "Save image"}</span>
            </a>
          ))}
        </div>
      )}
    </li>
  );
}

/** Founder OS Today: what needs you now, how the business is doing, what you are waiting on, and what has been done. Every row has its next action. */
export function Today({ token, go, notifyTest }: { token: string; go: (tab: string) => void; notifyTest: React.ReactNode }) {
  const { data, loading, error, reload } = useAdminGet<Data>(token, "/api/admin/today");
  const Act = ({ c }: { c: Card }) => !c.next ? null : c.next.href.startsWith("#") ? <button className={btn(c.tone === "warn" ? "primary" : "outline", "md")} onClick={() => go(c.next!.href.slice(1))}>{c.next.label}</button> : <Link className={btn("outline", "md")} href={c.next.href}>{c.next.label}</Link>;
  const Row = ({ c }: { c: Card }) => (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line py-5">
      <div className="min-w-0 max-w-xl"><p className="text-fine uppercase tracking-[0.2em] text-ash">{c.title}</p><p className={`mt-1 text-row ${c.tone === "warn" ? "text-gold" : "text-white"}`}>{c.headline}</p>{c.detail && <p className="mt-1 text-meta text-silver">{c.detail}</p>}</div>
      <Act c={c} />
    </li>
  );
  return (
    <Async loading={loading} error={error} retry={reload}>
      {data && (
        <div className="grid gap-14">
          <section aria-label="Today's content">
            <h2 className="t-h3 text-white">Today&apos;s content</h2>
            {data.today?.length ? <ul className="mt-4 border-t border-line">{data.today.map((p) => <Piece key={p.id} p={p} go={go} token={token} reload={reload} />)}</ul> : <p className="mt-4 border-t border-line py-6 text-meta text-ash">Nothing is scheduled for today.</p>}
            {data.tomorrow?.length ? <><p className="mt-8 text-fine uppercase tracking-[0.2em] text-ash">Tomorrow</p><ul className="mt-2 border-t border-line">{data.tomorrow.map((p) => <Piece key={p.id} p={p} go={go} token={token} reload={reload} />)}</ul></> : null}
          </section>
          <section aria-label="Today's priorities">
            <h2 className="t-h3 text-white">Needs you today</h2>
            {data.priorities.length ? <ul className="mt-4 border-t border-line">{data.priorities.map((c) => <Row key={c.key} c={c} />)}</ul> : <p className="mt-4 border-t border-line py-6 text-meta text-ash">Nothing needs you right now. Prepared work appears here the moment it is ready.</p>}
          </section>
          <section aria-label="Business overview"><h2 className="t-h3 text-white">How things stand</h2><ul className="mt-4 border-t border-line">{data.cards.map((c) => <Row key={c.key} c={c} />)}</ul></section>
          <section aria-label="Waiting on you"><h2 className="t-h3 text-white">Waiting on you</h2><ul className="mt-4 border-t border-line">{data.dependencies.map((c) => <Row key={c.key} c={c} />)}</ul></section>
          <section aria-label="Recently done"><h2 className="t-h3 text-white">Recently done</h2>
            {data.outcomes.length ? <ul className="mt-4 border-t border-line">{data.outcomes.map((o, i) => <li key={i} className="flex justify-between gap-4 border-b border-line py-3 text-meta"><span className="text-silver">{o.what}{o.subject ? ` · ${o.subject}` : ""}</span><span className="shrink-0 text-ash">{when(o.at)}</span></li>)}</ul> : <p className="mt-4 border-t border-line py-6 text-meta text-ash">Every approval, publish, payout and setting change is recorded here with the time.</p>}
          </section>
          {notifyTest}
        </div>
      )}
    </Async>
  );
}
