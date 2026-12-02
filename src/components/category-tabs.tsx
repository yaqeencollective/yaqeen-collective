"use client";

import { useState, type ReactNode } from "react";

export type Tab = { id: string; label: string; count: number };

/** Sticky pill filter (à la Hifdh Club) switching between pre-rendered panels — instant, no reload. */
export function CategoryTabs({ tabs, panels }: { tabs: Tab[]; panels: Record<string, ReactNode> }) {
  const [active, setActive] = useState(tabs[0]?.id);
  return (
    <>
      <div className="sticky top-16 z-20 -mx-5 border-b border-line bg-black/70 px-5 backdrop-blur-2xl lg:top-[68px] lg:-mx-10 lg:px-10">
        <div role="tablist" aria-label="Product categories" className="no-scrollbar flex gap-2 overflow-x-auto py-3">
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                onClick={() => setActive(t.id)}
                className={`shrink-0 rounded-full px-5 py-2.5 text-[13.5px] font-medium transition-[background-color,color,transform] duration-300 ease-[var(--ease-ios)] active:scale-95 ${
                  on ? "bg-snow text-black" : "bg-charcoal text-silver ring-hair hover:text-snow"
                }`}
              >
                {t.label}
                <span className={`tabular ml-2 text-xs ${on ? "text-black/50" : "text-ash"}`}>{t.count}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pt-10">
        {tabs.map((t) => (
          <div key={t.id} role="tabpanel" hidden={t.id !== active} className={t.id === active ? "animate-rise" : ""} style={{ animationDuration: "0.7s" }}>
            {panels[t.id]}
          </div>
        ))}
      </div>
    </>
  );
}
