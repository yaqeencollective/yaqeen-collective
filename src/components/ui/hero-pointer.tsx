"use client";

import { useEffect, useRef } from "react";

/**
 * Slow pointer depth for the hero: writes --hx / --hy (-1..1) on its section and nothing else. CSS turns that into a few
 * pixels of opposite drift on the footage and the headline. Fine pointers only, never under reduced motion, sleeps when
 * settled. Purely decorative: no layout, no content, no interaction.
 */
export function HeroPointer() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = ref.current?.closest("section") as HTMLElement | null;
    if (!host) return;
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const tick = () => {
      raf = 0;
      x += (tx - x) * 0.045; // slow on purpose
      y += (ty - y) * 0.045;
      host.style.setProperty("--hx", x.toFixed(4));
      host.style.setProperty("--hy", y.toFixed(4));
      if (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => { removeEventListener("pointermove", onMove); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <span ref={ref} aria-hidden className="hidden" />;
}
