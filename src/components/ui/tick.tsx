"use client";

import { useState } from "react";

/**
 * A figure that changes in place (qty, line price, subtotal). The new value settles in from the direction it moved
 * (6px, 140ms: frequent, so it must stay quiet). Remounts per value, so rapid repeated changes always show the latest.
 */
export function Tick({ n, children, className = "" }: { n: number; children: React.ReactNode; className?: string }) {
  const [last, setLast] = useState({ n, dir: 0 });
  if (n !== last.n) setLast({ n, dir: n > last.n ? 1 : -1 });
  const anim = last.dir === 0 ? "" : last.dir > 0 ? "[animation:swap-up_140ms_var(--ease-out)_both]" : "[animation:swap-down_140ms_var(--ease-out)_both]";
  return (
    <span key={n} className={`inline-block ${anim} ${className}`}>
      {children}
    </span>
  );
}
