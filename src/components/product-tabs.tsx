"use client";

import { useState, type ReactNode } from "react";

/** Segmented control + panel — replaces accordions with something that feels like an app. */
export function ProductTabs({ tabs }: { tabs: { id: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  return (
    <div className="rounded-[1.75rem] bg-charcoal p-2 ring-hair">
      <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-black/60 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === active}
            onClick={() => setActive(t.id)}
            className={`flex-1 shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-[13px] font-medium transition-[background-color,color] duration-300 ease-[var(--ease-ios)] ${
              t.id === active ? "bg-raised text-snow" : "text-silver hover:text-snow"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="px-4 pb-4 pt-5 sm:px-5">
        {tabs.map((t) => (
          <div key={t.id} role="tabpanel" hidden={t.id !== active} className={t.id === active ? "animate-rise" : ""} style={{ animationDuration: "0.6s" }}>
            {t.content}
          </div>
        ))}
      </div>
    </div>
  );
}
