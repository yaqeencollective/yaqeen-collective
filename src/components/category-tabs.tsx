"use client";

import { useState, type ReactNode } from "react";

export type Tab = { id: string; label: string; count: number };

/** Sticky filter chips switching between pre-rendered panels — instant, no reload. */
export function CategoryTabs({ tabs, panels }: { tabs: Tab[]; panels: Record<string, ReactNode> }) {
  const [active, setActive] = useState(tabs[0]?.id);
  return (
    <>
      <div className="sticky top-[var(--bar-h)] z-20 -mx-[var(--pad)] border-b border-line bg-black/85 px-[var(--pad)] backdrop-blur-xl">
        <div role="tablist" aria-label="Product categories" className="no-scrollbar flex gap-2 overflow-x-auto py-3">
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => setActive(t.id)}
                className={`shrink-0 rounded-full border px-4 py-2 text-[13.5px] font-medium transition-[background-color,color,border-color] duration-300 ease-[var(--ease-ios)] ${
                  on ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"
                }`}
              >
                {t.label}
                <span className={`tabular ml-1.5 text-xs ${on ? "text-black/60" : "text-ash"}`}>{t.count}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pt-8 md:pt-12">
        {tabs.map((t) => (
          <div key={t.id} role="tabpanel" hidden={t.id !== active} className={t.id === active ? "animate-fade" : ""}>
            {panels[t.id]}
          </div>
        ))}
      </div>
    </>
  );
}
