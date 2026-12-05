"use client";

import * as Dialog from "@radix-ui/react-dialog";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";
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
export function ProductGallery({ images: supplied, title }: { images: Img[]; title: string }) {
  const images = galleryOrder(supplied);
  const slides: (Img | null)[] = images.length ? images : [null];
  const [ref, api] = useEmblaCarousel({ loop: false, align: "start" });
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<number | null>(null);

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
    return (
    <button
      type="button"
      disabled={!img}
      onClick={() => setOpen(i)}
      aria-label={img ? `Zoom photo ${i + 1} of ${slides.length}` : undefined}
      id={`${idPrefix}-${i}`}
      className={`relative block aspect-square w-full scroll-mt-[var(--bar-h)] cursor-zoom-in overflow-hidden bg-obsidian ${img?.framed ? "" : "md:aspect-[4/5]"}`}
      style={fr.ground ? { background: fr.ground } : undefined}
    >
      <SmartImage src={img?.url} alt={img?.alt ?? title} fill priority={i === 0} quality={90} sizes="(min-width:1024px) 56vw, (min-width:768px) 52vw, 100vw" className={fr.fit === "contain" ? "object-contain p-[6%]" : "object-cover"} style={{ objectPosition: fr.objectPosition }} />
    </button>
    );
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
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5" aria-hidden>
            {slides.map((_, i) => (
              <span key={i} className={`h-1 rounded-full transition-all duration-[var(--dur-hover)] ${i === index ? "w-5 bg-white" : "w-1 bg-white/40"}`} />
            ))}
          </div>
        )}
      </div>

      {/* desktop: stacked */}
      <ul className="hidden md:grid md:grid-cols-1 md:gap-0.5">
        {slides.map((img, i) => <li key={img?.url ?? i}>{tile(img, i, "pgd")}</li>)}
      </ul>

      <Dialog.Root open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="dlg-fade fixed inset-0 z-[80] bg-black" />
          <Dialog.Content aria-describedby={undefined} className="dlg-fade fixed inset-0 z-[81] outline-none">
            <Dialog.Title className="sr-only">{title} photographs</Dialog.Title>
            {open !== null && <Viewer images={images} start={open} title={title} />}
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
  const [zoom, setZoom] = useState<number | null>(null);
  const [cur, setCur] = useState(start);
  useEffect(() => {
    if (!api) return;
    const on = () => { setCur(api.selectedScrollSnap()); setZoom(null); };
    api.on("select", on);
    return () => { api.off("select", on); };
  }, [api]);
  useEffect(() => {
    if (!api) return;
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight") api.scrollNext(); if (e.key === "ArrowLeft") api.scrollPrev(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [api]);

  return (
    <div className="flex h-full flex-col">
      <div ref={ref} className="min-h-0 flex-1 overflow-hidden">
        <ul className="flex h-full touch-pan-y">
          {images.map((img, i) => (
            <li key={img.url} className="h-full min-w-0 shrink-0 grow-0 basis-full">
              <div
                data-zoomed={zoom === i}
                onClick={() => setZoom((z) => (z === i ? null : i))}
                className={`no-scrollbar relative h-full w-full ${zoom === i ? "cursor-zoom-out overflow-auto" : "cursor-zoom-in overflow-hidden"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- full-resolution original is the point of the zoom viewer */}
                <img
                  src={img.url}
                  alt={img.alt || title}
                  draggable={false}
                  className={`select-none object-contain ${zoom === i ? "h-[220%] w-[220%] max-w-none" : "h-full w-full"}`}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="tabular py-4 text-center text-[13px] text-silver" aria-live="polite">{cur + 1} / {images.length}</p>
    </div>
  );
}
