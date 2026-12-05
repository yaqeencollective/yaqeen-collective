"use client";

import { useMemo, useState } from "react";
import { CardGrid } from "./product-card";
import { sortCards, SORTS, type CardProduct, type SortKey } from "@/lib/card";

export type Group = { id: string; label: string; cards: CardProduct[] };

/**
 * Instant filtering + sorting on the client (no navigation, no reload): category chips,
 * "in stock" toggle and a native sort menu (the iOS wheel on phones). Receives slim, serialised cards.
 */
export function ShopBrowser({ groups, showTabs = true }: { groups: Group[]; showTabs?: boolean }) {
  const all = useMemo(() => groups.flatMap((g) => g.cards), [groups]);
  const tabs = showTabs && groups.length > 1 ? [{ id: "all", label: "All", cards: all }, ...groups] : [{ id: "all", label: "All", cards: all }];
  const [tab, setTab] = useState("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [inStock, setInStock] = useState(false);

  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  const shown = useMemo(() => {
    const base = inStock ? current.cards.filter((c) => c.available) : current.cards;
    return sortCards(base, sort);
  }, [current, sort, inStock]);

  // Featured order on "All": one calm band per category (heading + count) instead of one undifferentiated wall of posters.
  const banded = current.id === "all" && groups.length > 1 && sort === "featured" && !inStock;

  return (
    <>
      <div className="-mx-[var(--pad)] border-b border-line bg-black px-[var(--pad)] sm:sticky sm:top-[var(--bar-h)] sm:z-20 sm:bg-black/90 sm:backdrop-blur-xl">
        <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
          {tabs.length > 1 && (
            <div role="tablist" aria-label="Categories" className="no-scrollbar -mx-[var(--pad)] flex min-w-0 gap-2 overflow-x-auto px-[var(--pad)] sm:mx-0 sm:flex-1 sm:px-0">
              {tabs.map((t) => {
                const on = t.id === current.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setTab(t.id)}
                    className={`press min-h-11 shrink-0 rounded-full border px-4 py-2 text-[14px] font-medium sm:min-h-0 transition-[background-color,color,border-color] duration-[var(--dur-hover)] ${
                      on ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"
                    }`}
                  >
                    {t.label}
                    <span className={`tabular ml-1.5 text-xs ${on ? "text-black/60" : "text-ash"}`}>{t.cards.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className={`flex shrink-0 items-center justify-between gap-2 ${tabs.length > 1 ? "" : "sm:ml-auto"}`}>
            <p className="tabular text-[13px] text-ash sm:hidden" aria-hidden>{shown.length} {shown.length === 1 ? "piece" : "pieces"}</p>
            <button
              type="button"
              aria-pressed={inStock}
              onClick={() => setInStock((v) => !v)}
              className={`press hidden rounded-full border px-4 py-2 text-[14px] font-medium transition-colors sm:block ${inStock ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"}`}
            >
              In stock
            </button>
            <label className="relative">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="press h-11 appearance-none sm:h-[38px] rounded-full border border-line-strong bg-transparent pl-4 pr-9 text-[14px] font-medium text-white transition-colors hover:border-white [&>option]:bg-black"
              >
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </label>
          </div>
        </div>
      </div>

      <div className="pt-8 md:pt-12" aria-live="polite">
        {banded ? (
          <div className="space-y-16 md:space-y-24">
            {groups.filter((g) => g.cards.length).map((g) => (
              <section key={g.id} aria-labelledby={`band-${g.id}`}>
                <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3 md:mb-8">
                  <h2 id={`band-${g.id}`} className="t-sub text-white">{g.label}</h2>
                  <button type="button" onClick={() => { setTab(g.id); window.scrollTo({ top: 0 }); }} className="tabular press -my-3 inline-flex min-h-11 items-center text-[13px] text-silver transition-colors hover:text-white">{g.cards.length} {g.cards.length === 1 ? "piece" : "pieces"}</button>
                </div>
                <CardGrid cards={sortCards(g.cards, "featured")} as="h3" />
              </section>
            ))}
          </div>
        ) : shown.length ? (
          <div key={`${current.id}-${sort}-${inStock}`} className="animate-fade"><CardGrid cards={shown} /></div>
        ) : (
          <p className="t-lead">Nothing matches. Try turning off the stock filter.</p>
        )}
      </div>
    </>
  );
}
