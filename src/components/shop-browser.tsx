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

  return (
    <>
      <div className="sticky top-[var(--bar-h)] z-20 -mx-[var(--pad)] border-b border-line bg-black/90 px-[var(--pad)] backdrop-blur-xl">
        <div className="flex items-center gap-3 py-3">
          {tabs.length > 1 && (
            <div role="tablist" aria-label="Categories" className="no-scrollbar -mr-3 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-3">
              {tabs.map((t) => {
                const on = t.id === current.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setTab(t.id)}
                    className={`press shrink-0 rounded-full border px-4 py-2 text-[16px] font-medium transition-[background-color,color,border-color] duration-300 ${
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
          <div className={`flex shrink-0 items-center gap-2 ${tabs.length > 1 ? "" : "ml-auto"}`}>
            <button
              type="button"
              aria-pressed={inStock}
              onClick={() => setInStock((v) => !v)}
              className={`press hidden rounded-full border px-4 py-2 text-[16px] font-medium transition-colors sm:block ${inStock ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"}`}
            >
              In stock
            </button>
            <label className="relative">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="press h-[38px] appearance-none rounded-full border border-line-strong bg-transparent pl-4 pr-9 text-[16px] font-medium text-white transition-colors hover:border-white [&>option]:bg-black"
              >
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </label>
          </div>
        </div>
      </div>

      <div className="pt-8 md:pt-12" aria-live="polite">
        {shown.length ? (
          <div key={`${current.id}-${sort}-${inStock}`} className="animate-fade"><CardGrid cards={shown} /></div>
        ) : (
          <p className="t-lead">Nothing matches — try turning off the stock filter.</p>
        )}
      </div>
    </>
  );
}
