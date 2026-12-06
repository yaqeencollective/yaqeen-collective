"use client";

import * as Dialog from "@radix-ui/react-dialog";
import useEmblaCarousel from "embla-carousel-react";
import { ViewTransition, useCallback, useEffect, useRef, useState } from "react";
import { usePresence } from "@/lib/use-presence";
import { useReturnFocus } from "@/lib/use-return-focus";
import { Pan } from "./ui/pan";
import { SmartImage } from "./ui/smart-image";
import type { ProductImage } from "@/lib/commerce/types";
import { frameStyle, galleryOrder } from "@/lib/media-roles";
import { IconClose } from "./ui/icons";

type Img = ProductImage;

/**
 * Phone: edge-to-edge swipe gallery (Embla) with a quiet counter and dots.
 * Desktop: photographs stacked edge to edge. Either way, tap/click opens a full-screen viewer (Radix Dialog)
 * where the image can be zoomed (tap to toggle 2.2×, then pan by scrolling).
 */
export function ProductGallery({ images: supplied, title, handle }: { images: Img[]; title: string; handle?: string }) {
  const images = galleryOrder(supplied);
  const slides: (Img | null)[] = images.length ? images : [null];
  const [ref, api] = useEmblaCarousel({ loop: false, align: "start" });
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(0);
  const [origin, setOrigin] = useState("50% 50%");
  const pres = usePresence(open, 200);
  const rf = useReturnFocus();

  const sync = useCallback(() => { if (api) setIndex(api.selectedScrollSnap()); }, [api]);
  useEffect(() => {
    if (!api) return;
    api.on("select", sync).on("reInit", sync);
    return () => { api.off("select", sync).off("reInit", sync); };
  }, [api, sync]);

  // Selecting a variant (e.g. a colour) with its own photo brings that photo into view instantly.
  useEffect(() => {
    const on = (e: Event) => {
      const i = images.findIndex((m) => m.url === (e as CustomEvent<string>).detail);
      if (i < 0) return;
      if (window.matchMedia("(min-width: 768px)").matches) document.getElementById(`pgd-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else api?.scrollTo(i);
    };
    window.addEventListener("yaqeen:variant-image", on);
    return () => window.removeEventListener("yaqeen:variant-image", on);
  }, [api, images]);

  const tile = (img: Img | null, i: number, idPrefix = "pg") => {
    const fr = frameStyle(img ?? undefined);
    const node = (
    <button
      type="button"
      disabled={!img}
      aria-hidden={img ? undefined : true}
      onClick={(e) => {
        // the viewer grows out of the photograph that was tapped
        const r = e.currentTarget.getBoundingClientRect();
        setOrigin(`${Math.round(r.left + r.width / 2)}px ${Math.round(r.top + r.height / 2)}px`);
        setStart(i);
        setOpen(true);
      }}
      aria-label={img ? `Zoom photo ${i + 1} of ${slides.length}` : undefined}
      id={`${idPrefix}-${i}`}
      className={`group relative block aspect-square w-full scroll-mt-[var(--bar-h)] cursor-zoom-in overflow-hidden bg-obsidian ${img?.framed ? "" : "md:aspect-[4/5]"}`}
      style={fr.ground ? { background: fr.ground } : undefined}
    >
      <Pan className="md:[&:not([data-live])]:transition-[translate,scale]">
      <SmartImage src={img?.url} alt={img?.alt ?? title} fill priority={i === 0} quality={90} sizes="(min-width:1024px) 56vw, (min-width:768px) 52vw, 100vw" className={fr.fit === "contain" ? "object-contain p-[6%]" : "object-cover"} style={{ objectPosition: fr.objectPosition }} />
      </Pan>
    </button>
    );
    // the lead photograph is the other end of the card's shared-element morph
    return i === 0 && handle ? (
      <ViewTransition name={`product-${handle}`} share="morph" default="none">{node}</ViewTransition>
    ) : node;
  };

  return (
    <div className="relative">
      {/* phone / tablet: carousel */}
      <div className="md:hidden">
        <div ref={ref} className="overflow-hidden" role="region" aria-roledescription="carousel" aria-label={`${title} photographs`}>
          <ul className="flex touch-pan-y">
            {slides.map((img, i) => (
              <li key={img?.url ?? i} className="min-w-0 shrink-0 grow-0 basis-full" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>
                {tile(img, i)}
              </li>
            ))}
          </ul>
        </div>
        {slides.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center" aria-hidden>
            {/* one pill glides between positions (transform only), instead of each dot resizing */}
            <div className="relative h-1" style={{ width: `${slides.length * 10 - 6}px` }}>
              {slides.map((_, i) => (
                <span key={i} className="absolute top-0 h-1 w-1 rounded-full bg-white/40" style={{ left: `${i * 10}px` }} />
              ))}
              <span
                className="absolute left-0 top-0 h-1 w-4 rounded-full bg-white transition-transform duration-[var(--dur-panel-sm)] ease-[var(--ease-out)]"
                style={{ transform: `translate3d(${Math.min(index * 10, (slides.length - 1) * 10 - 12)}px,0,0)` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* desktop: stacked */}
      <ul className="hidden md:grid md:grid-cols-1 md:gap-0.5">
        {slides.map((img, i) => <li key={img?.url ?? i}>{tile(img, i, "pgd")}</li>)}
      </ul>

      <Dialog.Root open={pres.mounted} onOpenChange={(o) => !o && setOpen(false)}>
        <Dialog.Portal>
          <Dialog.Overlay data-shown={pres.shown} className="ov-fade fixed inset-0 z-[80] bg-black" />
          <Dialog.Content
            aria-describedby={undefined}
            onOpenAutoFocus={rf.remember}
            onCloseAutoFocus={rf.onCloseAutoFocus}
            data-shown={pres.shown}
            style={{ "--ov-origin": origin } as React.CSSProperties}
            className="ov-pop fixed inset-0 z-[81] outline-none"
          >
            <Dialog.Title className="sr-only">{title} photographs</Dialog.Title>
            <Viewer images={images} start={start} title={title} />
            <Dialog.Close aria-label="Close" className="press absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20">
              <IconClose />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function Viewer({ images, start, title }: { images: Img[]; start: number; title: string }) {
  const [ref, api] = useEmblaCarousel({ startIndex: start, watchDrag: (_a, e) => !(e.target as HTMLElement).closest("[data-zoomed=true]") });
  const [zoom, setZoom] = useState<{ i: number; fx: number; fy: number } | null>(null);
  const [cur, setCur] = useState(start);
  const boxes = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (!api) return;
    const on = () => { setCur(api.selectedScrollSnap()); setZoom(null); };
    api.on("select", on);
    return () => { api.off("select", on); };
  }, [api]);
  useEffect(() => {
    if (!api) return;
    const k = (e: KeyboardEvent) => {
      if (zoom) return; // arrows pan a zoomed photograph (native scrolling) instead of changing it
      if (e.key === "ArrowRight") api.scrollNext();
      if (e.key === "ArrowLeft") api.scrollPrev();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [api, zoom]);
  // Zooming keeps the tapped point under the finger: scroll the enlarged photograph to it.
  useEffect(() => {
    if (!zoom) return;
    const box = boxes.current[zoom.i];
    if (!box) return;
    box.scrollLeft = zoom.fx * box.scrollWidth - box.clientWidth / 2;
    box.scrollTop = zoom.fy * box.scrollHeight - box.clientHeight / 2;
    box.focus({ preventScroll: true });
  }, [zoom]);

  const toggle = (i: number, e?: React.MouseEvent<HTMLDivElement>) => {
    if (zoom?.i === i) return setZoom(null);
    const r = e?.currentTarget.getBoundingClientRect();
    setZoom({ i, fx: r && e ? (e.clientX - r.left) / r.width : 0.5, fy: r && e ? (e.clientY - r.top) / r.height : 0.5 });
  };

  return (
    <div className="flex h-full flex-col">
      <div ref={ref} className="min-h-0 flex-1 overflow-hidden">
        <ul className="flex h-full touch-pan-y">
          {images.map((img, i) => {
            const z = zoom?.i === i ? zoom : null;
            return (
              <li key={img.url} className="h-full min-w-0 shrink-0 grow-0 basis-full">
                <div
                  ref={(el) => { boxes.current[i] = el; }}
                  role="button"
                  tabIndex={0}
                  aria-label={z ? "Zoom out" : "Zoom in"}
                  data-zoomed={Boolean(z)}
                  onClick={(e) => toggle(i, e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(i); } }}
                  className={`no-scrollbar relative h-full w-full ${z ? "cursor-zoom-out overflow-auto" : "cursor-zoom-in overflow-hidden"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- full-resolution original is the point of the zoom viewer */}
                  <img
                    src={img.url}
                    alt={img.alt || title}
                    draggable={false}
                    style={z ? { transformOrigin: `${z.fx * 100}% ${z.fy * 100}%`, animation: "zoom-in 300ms var(--ease-out) both" } : undefined}
                    className={`select-none object-contain ${z ? "h-[220%] w-[220%] max-w-none" : "h-full w-full"}`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="tabular py-4 text-center text-meta text-silver" aria-live="polite">{cur + 1} / {images.length}</p>
    </div>
  );
}
