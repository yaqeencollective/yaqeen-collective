"use client";

import { useEffect, useRef } from "react";

/**
 * Contextual cursor. Not a universal decorative cursor: it is invisible until the pointer is over an element carrying
 * data-cursor="Label", then a small ring with that label follows with a spring. Native cursor is never hidden.
 * Mouse only, off for touch and reduced motion.
 */
export function LabCursor() {
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ring.current!;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, on = false;
    const tick = () => {
      raf = 0;
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY;
      const t = (e.target as Element | null)?.closest?.("[data-cursor]") as HTMLElement | null;
      if (t) {
        if (!on) { x = tx; y = ty; on = true; }
        label.current!.textContent = t.dataset.cursor ?? "";
        el.dataset.on = "true";
      } else { on = false; el.dataset.on = "false"; }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", move); };
  }, []);
  return (
    <div ref={ring} className="lab-cursor" data-on="false" aria-hidden="true">
      <span ref={label} />
    </div>
  );
}
