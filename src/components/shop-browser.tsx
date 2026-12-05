"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSlider } from "./ui/slider";
import { CardGrid } from "./product-card";
import { sortCards, SORTS, type CardProduct, type SortKey } from "@/lib/card";

export type Group = { id: string; label: string; cards: CardProduct[] };

/**
 * Instant filtering + sorting on the client (no navigation, no reload): category chips,
 * "in stock" toggle and a native sort menu (the iOS wheel on phones). Receives slim, serialised cards.
 */
export function ShopBrowser({ groups, showTabs = true, featureFirst = false }: { groups: Group[]; showTabs?: boolean; featureFirst?: boolean }) {
  const all = useMemo(() => groups.flatMap((g) => g.cards), [groups]);
  const tabs = showTabs && groups.length > 1 ? [{ id: "all", label: "All", cards: all }, ...groups] : [{ id: "all", label: "All", cards: all }];
  const [tab, setTab] = useState("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [inStock, setInStock] = useState(false);
  // Filtering and sorting are layout-aware (FLIP): measure every card, apply the change, then play each card from where it was to where it is.
  // Cards that were not on screen rise in; nothing is ever held back, and reduced motion swaps instantly.
  const grid = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const measure = () => {
    const m = new Map<string, DOMRect>();
    grid.current?.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      const r = el.getBoundingClientRect();
      m.set(el.dataset.flip!, new DOMRect(r.left + window.scrollX, r.top + window.scrollY, r.width, r.height));
    });
    return m;
  };
  const change = (fn: () => void) => {
    if (typeof matchMedia !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches) before.current = measure();
    fn();
  };
  const pick = <T,>(set: (v: T) => void) => (v: T) => change(() => set(v));

  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  const shown = useMemo(() => {
    const base = inStock ? current.cards.filter((c) => c.available) : current.cards;
    return sortCards(base, sort);
  }, [current, sort, inStock]);

  // Featured order on "All": one calm band per category (heading + count) instead of one undifferentiated wall of posters.
  const { root: tabRoot, ind: tabInd } = useSlider<HTMLDivElement>(current.id);
  const banded = current.id === "all" && groups.length > 1 && sort === "featured" && !inStock;

  useLayoutEffect(() => {
    const prev = before.current;
    before.current = null;
    if (!prev || !grid.current) return;
    let i = 0;
    grid.current.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      const was = prev.get(el.dataset.flip!);
      const r = el.getBoundingClientRect();
      const now = { x: r.left + window.scrollX, y: r.top + window.scrollY };
      const dx = was ? was.left - now.x : 0;
      const dy = was ? was.top - now.y : 0;
      const near = was && Math.abs(dy) < 520 && Math.abs(dx) < 900;
      if (near && Math.abs(dx) < 1 && Math.abs(dy) < 1) return; // did not move
      el.animate(
        near
          ? [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: "none" }]
          : [{ opacity: 0, transform: "translate3d(0, 18px, 0) scale(0.975)" }, { opacity: 1, transform: "none" }],
        { duration: near ? 480 : 420, easing: near ? "cubic-bezier(0.32, 0.72, 0, 1)" : "cubic-bezier(0.23, 1, 0.32, 1)", delay: near ? 0 : Math.min(i++, 8) * 28, fill: "backwards" },
      );
    });
  });

  return (
    <>
      <div className="-mx-[var(--pad)] border-b border-line bg-black px-[var(--pad)] sm:sticky sm:top-[var(--bar-h)] sm:z-20 sm:bg-black/90 sm:backdrop-blur-xl">
        <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
          {tabs.length > 1 && (
            <div ref={tabRoot} role="tablist" aria-label="Categories" className="no-scrollbar relative -mx-[var(--pad)] flex min-w-0 gap-2 overflow-x-auto px-[var(--pad)] sm:mx-0 sm:flex-1 sm:px-0">
              <span ref={tabInd} aria-hidden data-ready="false" className="slider pointer-events-none absolute left-0 top-0 rounded-full bg-white" />
              {tabs.map((t) => {
                const on = t.id === current.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    data-slide={t.id}
                    aria-selected={on}
                    onClick={(e) => {
                      pick(setTab)(t.id);
                      // keep the chosen chip comfortably in view on a swiped row
                      const el = e.currentTarget, row = tabRoot.current;
                      if (row) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
                    }}
                    className={`press relative min-h-11 shrink-0 rounded-full border px-4 py-2 text-meta font-medium transition-[color,border-color] duration-[var(--dur-ui)] ease-[var(--ease-out)] sm:min-h-0 ${
                      on ? "border-white text-black" : "border-line-strong text-white/80 [@media(hover:hover)]:hover:border-white [@media(hover:hover)]:hover:text-white"
                    }`}
                  >
                    {t.label}
                    <span className={`tabular ml-1.5 text-fine transition-colors duration-[var(--dur-ui)] ${on ? "text-black/60" : "text-ash"}`}>{t.cards.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className={`flex shrink-0 items-center justify-between gap-2 ${tabs.length > 1 ? "" : "sm:ml-auto"}`}>
            <p className="tabular text-meta text-ash sm:hidden" aria-hidden>{shown.length} {shown.length === 1 ? "piece" : "pieces"}</p>
            <button
              type="button"
              aria-pressed={inStock}
              onClick={() => change(() => setInStock((v) => !v))}
              className={`press hidden rounded-full border px-4 py-2 text-meta font-medium transition-colors sm:block ${inStock ? "border-white bg-white text-black" : "border-line-strong text-white/80 hover:border-white hover:text-white"}`}
            >
              In stock
            </button>
            {/* phones: the native sort sheet (the iOS wheel); from 640px an origin-aware menu */}
            <label className="relative sm:hidden">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) => pick(setSort)(e.target.value as SortKey)}
                className="press h-11 appearance-none rounded-full border border-line-strong bg-transparent pl-4 pr-9 text-meta font-medium text-white transition-colors hover:border-white [&>option]:bg-black"
              >
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </label>
            <SortMenu value={sort} onChange={pick(setSort)} />
          </div>
        </div>
      </div>

      <div ref={grid} className="pt-8 md:pt-12" aria-live="polite">
        {banded ? (
          <div className="space-y-16 md:space-y-24">
            {groups.filter((g) => g.cards.length).map((g) => (
              <section key={g.id} aria-labelledby={`band-${g.id}`}>
                <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3 md:mb-8">
                  <h2 id={`band-${g.id}`} className="t-sub text-white">{g.label}</h2>
                  <button type="button" onClick={() => { change(() => setTab(g.id)); window.scrollTo({ top: 0 }); }} className="tabular press -my-3 inline-flex min-h-11 items-center text-meta text-silver transition-colors hover:text-white">{g.cards.length} {g.cards.length === 1 ? "piece" : "pieces"}</button>
                </div>
                <CardGrid cards={sortCards(g.cards, "featured")} as="h3" animate={false} />
              </section>
            ))}
          </div>
        ) : shown.length ? (
          <div><CardGrid cards={shown} animate={false} featureFirst={featureFirst && sort === "featured" && !inStock && current.id !== "all"} /></div>
        ) : (
          <p className="t-lead">Nothing matches. Try turning off the stock filter.</p>
        )}
      </div>
    </>
  );
}

/** Sort menu (from 640px). Opens from its own corner (scale 0.95 + fade, never from zero), closes on outside press / Esc / choice,
 *  and returns focus to its button. Arrow keys, Home and End move through the options. */
function SortMenu({ value, onChange }: { value: SortKey; onChange: (k: SortKey) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const label = SORTS.find((s) => s.key === value)?.label ?? "Featured";

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const items = () => Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
  const toggle = (next: boolean) => {
    setOpen(next);
    if (next) requestAnimationFrame(() => (items().find((i) => i.getAttribute("aria-checked") === "true") ?? items()[0])?.focus());
  };
  const onKeys = (e: React.KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); button.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={wrap} className="relative hidden sm:block" onKeyDown={onKeys}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => toggle(!open)}
        className="press inline-flex h-[38px] items-center gap-2 rounded-full border border-line-strong pl-4 pr-3 text-meta font-medium text-white transition-colors hover:border-white"
      >
        <span className="text-ash">Sort</span> {label}
        <svg aria-hidden viewBox="0 0 24 24" className={`h-4 w-4 text-white/70 transition-transform duration-[var(--dur-ui)] ease-[var(--ease-out)] ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div
        role="menu"
        aria-label="Sort by"
        data-open={open}
        inert={!open || undefined}
        style={{ "--pop-origin": "100% 0" } as React.CSSProperties}
        className="pop absolute right-0 top-full z-30 mt-2 w-60 rounded-2xl border border-line-strong bg-[#0f0f0f] p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)]"
      >
        {SORTS.map((s) => {
          const on = s.key === value;
          return (
            <button
              key={s.key}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              tabIndex={open ? 0 : -1}
              onClick={() => { onChange(s.key); setOpen(false); button.current?.focus(); }}
              className={`flex min-h-10 w-full items-center justify-between rounded-xl px-3.5 text-left text-meta transition-colors duration-[var(--dur-hover)] hover:bg-white/8 focus-visible:bg-white/8 ${on ? "font-medium text-white" : "text-silver"}`}
            >
              {s.label}
              {on && <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5 text-gold" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 8.5 3 3 6-7" /></svg>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
