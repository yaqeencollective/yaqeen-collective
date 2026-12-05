"use client";

import { useRef, type ReactNode } from "react";

/**
 * Desktop-only magnetic pull: the wrapper drifts a few pixels toward the pointer while it is over it, then settles back.
 * Fine pointers only (never touch, never reduced motion), movement is capped, and it writes the individual `translate`
 * property so it never fights a button's own press `scale`. Use sparingly: one hero action and the header icons.
 */
export function Magnet({ children, className = "", strength = 0.18, max = 5 }: { children: ReactNode; className?: string; strength?: number; max?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const clamp = (n: number) => Math.max(-max, Math.min(max, n));
  const move = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.dataset.live = "true";
    el.style.setProperty("--mx", `${clamp((e.clientX - (r.left + r.width / 2)) * strength).toFixed(2)}px`);
    el.style.setProperty("--my", `${clamp((e.clientY - (r.top + r.height / 2)) * strength).toFixed(2)}px`);
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    delete el.dataset.live;
    el.style.removeProperty("--mx");
    el.style.removeProperty("--my");
  };
  return (
    <span ref={ref} onPointerMove={move} onPointerLeave={leave} className={`magnet ${className}`}>
      {children}
    </span>
  );
}
