"use client";

import Link from "next/link";
import { useState } from "react";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";

type Card = { key: string; title: string; headline: string; detail?: string; tone?: "warn"; next?: { label: string; href: string } };
type Piece = { id: string; title: string; platform: string; time: string; stage: string; status: string; asset: string | null; caption: string; published: boolean };
type Data = { generatedAt: string; today?: Piece[]; tomorrow?: Piece[]; priorities: Card[]; cards: Card[]; dependencies: Card[]; outcomes: { at: string; what: string; subject: string | null }[] };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });


function Piece({ p, go }: { p: Piece; go: (tab: string) => void }) {
  const [msg, setMsg] = useState("");
  const copy = async () => { try { await navigator.clipboard.writeText(p.caption); setMsg("Caption copied"); } catch { setMsg("Could not copy"); } setTimeout(() => setMsg(""), 2500); };
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-5">
      {p.asset && /\.(png|jpe?g|webp)$/i.test(p.asset) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.asset} alt="" className="h-24 w-[4.8rem] shrink-0 object-cover" loading="lazy" /> : null}
      <div className="min-w-0 flex-1" style={{ minWidth: "12rem" }}>
        <p className="text-fine uppercase tracking-[0.2em] text-ash">{p.time} · {p.platform}</p>
        <p className="mt-1 text-row text-white">{p.title}</p>
        <p className={`mt-1 text-meta ${p.published ? "text-ash" : "text-silver"}`}>{p.stage}{msg ? ` · ${msg}` : ""}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {p.asset && <a className={btn("outline", "md")} href={p.asset} download>Download image</a>}
        <button className={btn("outline", "md")} onClick={copy}>Copy caption</button>
        <button className={btn("primary", "md")} onClick={() => { window.history.replaceState(null, "", `/admin/growth?content=${encodeURIComponent(p.id)}#content`); go("content"); }}>Open</button>
      </div>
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
            {data.today?.length ? <ul className="mt-4 border-t border-line">{data.today.map((p) => <Piece key={p.id} p={p} go={go} />)}</ul> : <p className="mt-4 border-t border-line py-6 text-meta text-ash">Nothing is scheduled for today.</p>}
            {data.tomorrow?.length ? <><p className="mt-8 text-fine uppercase tracking-[0.2em] text-ash">Tomorrow</p><ul className="mt-2 border-t border-line">{data.tomorrow.map((p) => <Piece key={p.id} p={p} go={go} />)}</ul></> : null}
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
