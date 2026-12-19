"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { IconArrow } from "./ui/icons";

/**
 * Horizontal rail on Embla (MIT): mouse-drag + touch momentum, snap, keyboard-reachable controls.
 * The viewport carries the page gutter as padding, so photography bleeds to the screen edge while the
 * first card still aligns with the grid.
 */
export function Rail({ children, header, fill }: { children: ReactNode; header?: ReactNode; fill?: boolean }) {
  const [ref, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", dragFree: true, skipSnaps: true });
  const [can, setCan] = useState({ prev: false, next: true });

  const sync = useCallback(() => {
    if (api) setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() });
  }, [api]);

  useEffect(() => {
    if (!api) return;
    api.on("select", sync).on("reInit", sync).on("scroll", sync);
    queueMicrotask(sync);
    return () => { api.off("select", sync).off("reInit", sync).off("scroll", sync); };
  }, [api, sync]);

  const ctl = "press flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-white transition-[opacity,border-color] hover:border-white disabled:pointer-events-none disabled:opacity-30";
  return (
    <div>
      <div className="mb-[var(--space-head)] flex items-end justify-between gap-6">
        <div className="min-w-0">{header}</div>
        <div className={`hidden shrink-0 gap-2 ${can.prev || can.next ? "md:flex" : ""}`}>
          <button type="button" aria-label="Previous" disabled={!can.prev} onClick={() => api?.scrollPrev()} className={ctl}><IconArrow size={18} className="rotate-180" /></button>
          <button type="button" aria-label="Next" disabled={!can.next} onClick={() => api?.scrollNext()} className={ctl}><IconArrow size={18} /></button>
        </div>
      </div>
      <div ref={ref} className="-mx-[var(--pad)] cursor-grab overflow-hidden px-[var(--pad)] active:cursor-grabbing" role="region" aria-roledescription="carousel" aria-label="Products">
        <div className={`flex touch-pan-y pr-[var(--pad)] ${fill ? "lg:grid lg:grid-cols-3 lg:gap-x-5 lg:pr-0" : ""}`}>{children}</div>
      </div>
    </div>
  );
}
