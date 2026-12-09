"use client";

import { useEffect, useRef, type ReactNode } from "react";

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

/**
 * One rAF writer per scene. Writes three CSS variables on the scene root and nothing else, so every visual is
 * compositor-only CSS: --p scroll progress through the track (0..1), --px / --py pointer (-1..1, fine pointers only).
 * Values are smoothed (critically damped lerp), the loop sleeps when settled, and reduced motion jumps straight to
 * the scroll value and ignores the pointer. No scroll hijacking: native scrolling is untouched.
 */
export function Scene({ className = "", children, as: Tag = "div" }: { className?: string; children: ReactNode; as?: "div" | "section" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    let p = 0, tp = 0, px = 0, py = 0, tx = 0, ty = 0, raf = 0;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - innerHeight;
      tp = span > 0 ? clamp(-r.top / span) : 0;
    };
    const write = () => {
      el.style.setProperty("--p", p.toFixed(4));
      el.style.setProperty("--px", px.toFixed(4));
      el.style.setProperty("--py", py.toFixed(4));
    };
    const tick = () => {
      raf = 0;
      p += (tp - p) * (reduce ? 1 : 0.14);
      px += (tx - px) * 0.08;
      py += (ty - py) * 0.08;
      write();
      if (Math.abs(tp - p) > 0.0004 || Math.abs(tx - px) > 0.0004 || Math.abs(ty - py) > 0.0004) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onScroll = () => { measure(); kick(); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / innerWidth) * 2 - 1;
      ty = (e.clientY / innerHeight) * 2 - 1;
      kick();
    };
    measure(); p = tp; write();
    el.dataset.ready = "true";
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    if (fine && !reduce) addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("pointermove", onMove);
    };
  }, []);
  return <Tag ref={ref as never} className={className}>{children}</Tag>;
}
