"use client";

import Link from "next/link";
import { btn } from "../ui/button";
import { Async, useAdminGet } from "./admin-frame";

type Card = { key: string; title: string; headline: string; detail?: string; tone?: "warn"; next?: { label: string; href: string } };
type Data = { generatedAt: string; priorities: Card[]; cards: Card[]; dependencies: Card[]; outcomes: { at: string; what: string; subject: string | null }[] };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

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
