"use client";

import { useRef, type ReactNode } from "react";

/**
 * Cursor-aware photograph: inside its frame the picture leans a few pixels toward the pointer (parallax against the frame)
 * with a slight push-in, then settles when the pointer leaves. Place it as the first child of a `relative overflow-hidden` frame.
 * Fine pointers only (mouse), never on touch, off for reduced motion; writes CSS variables on one element, no re-render.
 * Amplitude is deliberately small: the movement should be felt, not watched.
 */
export function Pan({ children, amp = 7, className = "" }: { children: ReactNode; amp?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const ok = (e: React.PointerEvent) =>
    e.pointerType === "mouse" && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const move = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || !ok(e)) return;
    const r = el.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width - 0.5) * 2; // -1..1
    const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
    el.dataset.live = "true";
    el.style.setProperty("--px", `${(-nx * amp).toFixed(2)}px`);
    el.style.setProperty("--py", `${(-ny * amp).toFixed(2)}px`);
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    delete el.dataset.live;
    el.style.removeProperty("--px");
    el.style.removeProperty("--py");
  };
  return (
    <span ref={ref} onPointerEnter={move} onPointerMove={move} onPointerLeave={leave} className={`pan absolute inset-0 block ${className}`}>
      {children}
    </span>
  );
}
