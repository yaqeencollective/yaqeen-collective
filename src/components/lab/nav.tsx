"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MENU } from "./data";

/**
 * Prototype navigation. Observed in the reference study: a fixed bar that leaves on scroll down and returns on scroll up
 * (SoundHound, 0.5s ease-out), a single mega panel under the bar with a featured visual beside the links (SoundHound),
 * a persistent primary action (all three). Built here with real buttons, aria-expanded, Escape to close, a contextual
 * preview that cross-fades with the hovered link, and a full-screen staggered sheet on small screens.
 */
export function LabNav() {
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const last = useRef(0);
  const wrap = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = scrollY;
      setHidden(y > 140 && y > last.current + 4 && !open);
      if (y < last.current - 4) setHidden(false);
      last.current = y;
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setSheet(false); } };
    const onDoc = (e: PointerEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(null); };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onDoc);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("keydown", onKey); removeEventListener("pointerdown", onDoc); };
  }, [open]);

  useEffect(() => { document.documentElement.style.overflow = sheet ? "hidden" : ""; return () => { document.documentElement.style.overflow = ""; }; }, [sheet]);

  const cur = MENU.find((m) => m.key === open);
  return (
    <header ref={wrap} className="lab-nav" data-hidden={hidden} data-open={open ? "true" : "false"} onPointerLeave={(e) => { if (e.pointerType === "mouse") setOpen(null); }}>
      <div className="lab-nav-bar">
        <Link href="/lab" className="lab-mark" aria-label="Yaqeen Collective, prototype home">Yaqeen<span>Collective</span></Link>
        <nav className="lab-nav-links" aria-label="Primary">
          {MENU.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-expanded={open === m.key}
              aria-controls={`lab-panel-${m.key}`}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { setOpen(m.key); setPreview(m.links[0].img); } }}
              onClick={() => { setOpen(open === m.key ? null : m.key); setPreview(m.links[0].img); }}
            >
              {m.label}
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
            </button>
          ))}
          <Link href="/reviews">Reviews</Link>
        </nav>
        <Link href="/shop" className="lab-cta">Shop</Link>
        <button type="button" className="lab-burger" aria-label={sheet ? "Close menu" : "Open menu"} aria-expanded={sheet} onClick={() => setSheet(!sheet)}>
          <span /><span />
        </button>
      </div>

      <div className="lab-panel" id={`lab-panel-${cur?.key ?? "none"}`} aria-hidden={!cur} data-on={!!cur}>
        {cur && (
          <div className="lab-panel-inner" key={cur.key}>
            <div className="lab-panel-links">
              <Link href={cur.href} className="lab-panel-head">{cur.label}<small>{cur.note}</small></Link>
              <ul>
                {cur.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onPointerEnter={() => setPreview(l.img)} onFocus={() => setPreview(l.img)}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lab-panel-visual" aria-hidden="true">
              {[...new Set(cur.links.map((l) => l.img))].map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" data-show={preview === src} loading="lazy" decoding="async" />
              ))}
              <span>Concept preview</span>
            </div>
          </div>
        )}
      </div>

      <div className="lab-sheet" data-on={sheet} aria-hidden={!sheet}>
        <ul>
          {MENU.map((m, i) => (
            <li key={m.key} style={{ ["--i" as string]: i }}>
              <Link href={m.href} onClick={() => setSheet(false)} tabIndex={sheet ? 0 : -1}>{m.label}<small>{m.note}</small></Link>
            </li>
          ))}
          <li style={{ ["--i" as string]: MENU.length }}><Link href="/shop" className="lab-sheet-cta" onClick={() => setSheet(false)} tabIndex={sheet ? 0 : -1}>Shop everything</Link></li>
        </ul>
      </div>
    </header>
  );
}
