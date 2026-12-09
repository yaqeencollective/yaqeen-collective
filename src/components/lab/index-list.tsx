"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ROWS } from "./data";

/** Collection index: large rows, a preview that follows the pointer on fine pointers, inline thumbnails on touch. Real links. */
export function IndexList() {
  const [on, setOn] = useState<number | null>(null);
  const pv = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const tick = () => { raf = 0; x += (tx - x) * 0.14; y += (ty - y) * 0.14; if (pv.current) pv.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) raf = requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => { tx = e.clientX + 28; ty = e.clientY - 120; if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", move); };
  }, []);
  return (
    <div className="idx" onPointerLeave={() => setOn(null)}>
      <ul>
        {ROWS.map((r, i) => (
          <li key={r.title} data-dim={on !== null && on !== i}>
            <Link href={r.href} data-cursor="View" onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
              <span className="idx-n">0{i + 1}</span>
              <span className="idx-t">{r.title}</span>
              <span className="idx-s">{r.sub}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="idx-thumb" src={r.img} alt="" loading="lazy" decoding="async" />
            </Link>
          </li>
        ))}
      </ul>
      <div ref={pv} className="idx-preview" data-on={on !== null} aria-hidden="true">
        {ROWS.map((r, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={r.title} src={r.img} alt="" data-show={on === i} loading="lazy" decoding="async" />
        ))}
      </div>
    </div>
  );
}
