"use client";

import { useState } from "react";
import { SmartImage } from "./ui/smart-image";

type Img = { url: string; alt: string };

/** Phone: full-bleed swipe gallery with a quiet counter. Desktop: the photographs stacked edge to edge. */
export function ProductGallery({ images, title }: { images: Img[]; title: string }) {
  const [index, setIndex] = useState(0);
  const slides: (Img | null)[] = images.length ? images : [null];

  return (
    <div className="relative">
      <ul
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:grid lg:grid-cols-1 lg:gap-0.5 lg:overflow-visible"
      >
        {slides.map((img, i) => (
          <li key={img?.url ?? i} className="w-full shrink-0 snap-center">
            <div className="relative aspect-square overflow-hidden bg-obsidian">
              <SmartImage
                src={img?.url}
                alt={img?.alt ?? title}
                fill
                priority={i === 0}
                quality={90}
                sizes="(min-width:1024px) 55vw, 100vw"
                className="object-cover"
              />
            </div>
          </li>
        ))}
      </ul>
      {slides.length > 1 && (
        <p className="tabular pointer-events-none absolute bottom-3 right-3 bg-black/60 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm lg:hidden" aria-live="polite">
          {index + 1} / {slides.length}
        </p>
      )}
    </div>
  );
}
