"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A typographic list that reads itself as you scroll: the line at the centre of the screen is lit and its explanation appears, the rest recede.
 * No icons, no cards. With reduced motion (or no JavaScript) every line is simply shown in full.
 */
export function ScrollList({ label, items }: { label: string; items: { title: string; text: string }[] }) {
  const [active, setActive] = useState(0); const [motion, setMotion] = useState(false);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setMotion(true);
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i)); }, { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((el) => el && io.observe(el)); return () => io.disconnect();
  }, []);
  return (
    <section className="wrap py-24 lg:py-40" aria-label={label}>
      <div className="flex items-baseline justify-between border-b border-white/[0.14] pb-5 text-[0.78rem] uppercase tracking-[0.3em] text-[#8a8a8a]">
        <span>{label}</span><span className="tabular-nums" aria-hidden>{String(active + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
      </div>
      <ul>
        {items.map((it, i) => {
          const on = !motion || i === active;
          return (
            <li key={it.title} data-i={i} ref={(el) => { refs.current[i] = el; }} className="grid gap-4 border-b border-white/[0.14] py-[clamp(2.5rem,9vh,5rem)] lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-16">
              <h2 className={`text-[clamp(2.6rem,9vw,7.5rem)] font-medium leading-[0.92] tracking-[-0.055em] transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${on ? "opacity-100" : "translate-x-0 opacity-[0.22]"}`}>{it.title}</h2>
              <p className={`max-w-sm text-[1.05rem] leading-relaxed text-[#a1a1a1] transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${on ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>{it.text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
