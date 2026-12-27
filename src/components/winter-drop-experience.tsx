"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { WinterDropForm } from "./winter-drop-form";

type Img = { src: string; alt: string; concept?: boolean; colour?: string; view?: string };
const VIEWS: { key: string; label: string }[] = [{ key: "front", label: "Front embroidery" }, { key: "cuff", label: "Sleeve and cuff" }, { key: "hood", label: "Hood from behind" }, { key: "hem", label: "Bottom hem and fabric" }];
const SWATCH: Record<string, string> = { Black: "#0b0b0c", "Charcoal grey": "#8b9096", Grey: "#8b9096", Navy: "#1d3a70" };
const swatchLabel = (c: string) => (c === "Charcoal grey" ? "Grey" : c === "Navy" ? "Navy Blue" : c);

/**
 * The Winter Collection product experience: one large image, four thumbnails (front embroidery, cuff, hood, hem), three colour swatches that swap all four
 * photographs while keeping the current angle, swipe on touch, tap to enlarge. Colour and size sit beside the gallery on desktop and directly under it on
 * mobile; registration is the last step. Imagery is flagged as concept imagery until real product photography exists.
 */
export function WinterDropExperience({ colours, sizes, images, consentText, open, intentPrice, privacy, initialColour }: { initialColour?: string; colours: string[]; sizes: string[]; images: Img[]; consentText: string; open: boolean; intentPrice: string | null; privacy: React.ReactNode }) {
  const [colour, setColour] = useState(initialColour ?? colours[0] ?? ""); const [confirmed, setConfirmed] = useState(false);   // Black is shown first, but the customer must tap a swatch to choose it
  const [view, setView] = useState(0);
  const [zoom, setZoom] = useState(false);
  const forColour = (c: string) => VIEWS.map((v) => images.find((im) => im.colour === c && im.view === v.key)).filter(Boolean) as Img[];
  const shown = forColour(colour); const cur = shown[Math.min(view, shown.length - 1)];
  const concept = images.some((i) => i.concept);
  const go = useCallback((d: number) => setView((v) => (v + d + shown.length) % Math.max(1, shown.length)), [shown.length]);
  const drag = useRef<{ x: number; t: number } | null>(null); const moved = useRef(false);
  // Warm the other colours once the page is idle so a colour change is instant.
  useEffect(() => { const t = window.setTimeout(() => { for (const im of images) { const i = new window.Image(); i.src = im.src; } }, 1500); return () => window.clearTimeout(t); }, [images]);
  useEffect(() => { if (!zoom) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(false); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }; window.addEventListener("keydown", k); document.body.style.overflow = "hidden"; return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; }; }, [zoom, go]);
  const down = (e: React.PointerEvent) => { drag.current = { x: e.clientX, t: Date.now() }; moved.current = false; };
  const up = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 40) { moved.current = true; go(dx < 0 ? 1 : -1); } };

  if (!cur) return null;
  return (
    <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-14">
      <div className="md:sticky md:top-24 md:self-start">
        <div className="relative aspect-[4/5] max-h-[68svh] w-full touch-pan-y select-none overflow-hidden bg-[#0a0a0a] md:max-h-none" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
          <button type="button" aria-label={`Enlarge: ${cur.alt}`} onClick={() => { if (!moved.current) setZoom(true); }} className="absolute inset-0 z-10 cursor-zoom-in" />
          <Image key={cur.src} src={cur.src} alt={cur.alt} fill priority sizes="(min-width:768px) 560px, 100vw" className="animate-swap object-cover" draggable={false} />
          {concept && <span className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-full bg-black/60 px-3 py-1 text-fine text-silver backdrop-blur">Concept imagery</span>}
          <span className="pointer-events-none absolute right-3 top-3 z-20 text-fine text-silver/80" aria-hidden>{view + 1} / {shown.length}</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Photographs">
          {shown.map((im, i) => (
            <button key={im.src} type="button" aria-label={VIEWS[i]?.label ?? `View ${i + 1}`} aria-current={i === view} onClick={() => setView(i)} className={`relative aspect-square overflow-hidden border transition-colors duration-[var(--dur-ui)] ${i === view ? "border-white" : "border-line opacity-70 hover:opacity-100"}`}>
              <Image src={im.src} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
        {concept && <p className="mt-3 text-fine text-ash">Concept imagery. Final product photography to follow; fabric, colour and detailing may differ slightly.</p>}
      </div>

      <div>
        <p className="t-label mb-3 text-gold">The Winter Collection</p>
        <h1 className="t-sub text-white md:text-[2rem] md:leading-tight">Moroccan Hooded Djellaba</h1>
        <p className="mt-3 max-w-md text-ui text-silver">Register for priority access and exclusive introductory pricing. Free, no payment.</p>
        <fieldset className="mt-8">
          <legend className="mb-3 flex w-full justify-between text-meta"><span className="font-medium text-white">Colour</span><span className="text-silver">{confirmed ? swatchLabel(colour) : `${swatchLabel(colour)} shown. Tap a colour to choose`}</span></legend>
          <div className="flex gap-4">{colours.map((c) => (
            <button key={c} type="button" aria-label={swatchLabel(c)} aria-pressed={confirmed && colour === c} onClick={() => { setColour(c); setConfirmed(true); }} className={`press relative h-12 w-12 rounded-full border-2 transition-transform duration-[var(--dur-ui)] ${confirmed && colour === c ? "scale-105 border-white" : "border-line-strong"}`} style={{ background: SWATCH[c] ?? "#444" }}><span className="sr-only">{swatchLabel(c)}</span></button>
          ))}</div>
        </fieldset>
        <div className="mt-8" id="join"><WinterDropForm colours={colours} sizes={sizes} consentText={consentText} open={open} intentPrice={intentPrice} colour={colour} onColour={(c) => { setColour(c); setConfirmed(true); }} colourConfirmed={confirmed} hideColour /></div>
        <div className="mt-8">{privacy}</div>
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label="Enlarged photograph" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95" onPointerDown={down} onPointerUp={up}>
          <div className="relative h-full w-full max-w-3xl touch-pan-y"><Image key={cur.src} src={cur.src} alt={cur.alt} fill sizes="100vw" className="animate-swap object-contain" draggable={false} /></div>
          <button type="button" autoFocus onClick={() => setZoom(false)} aria-label="Close" className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full border border-line-strong text-white">✕</button>
          <button type="button" onClick={() => go(-1)} aria-label="Previous photograph" className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 rounded-full border border-line-strong text-white md:block">‹</button>
          <button type="button" onClick={() => go(1)} aria-label="Next photograph" className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 rounded-full border border-line-strong text-white md:block">›</button>
          {concept && <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-fine text-silver">Concept imagery</span>}
        </div>
      )}
    </div>
  );
}
