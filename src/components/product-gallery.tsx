"use client";

import { useRef, useState } from "react";
import { SmartImage } from "./ui/smart-image";

type Img = { url: string; alt: string };

/** Mobile: full-width swipe gallery with dots. Desktop: stacked large tiles. */
export function ProductGallery({ images, title }: { images: Img[]; title: string }) {
  const rail = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const slides: (Img | null)[] = images.length ? images : [null];

  return (
    <div className="relative">
      <ul
        ref={rail}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 lg:mx-0 lg:grid lg:grid-cols-1 lg:gap-4 lg:overflow-visible lg:px-0"
      >
        {slides.map((img, i) => (
          <li key={img?.url ?? i} className="w-full shrink-0 snap-center">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-charcoal ring-hair lg:rounded-[2.5rem]">
              <SmartImage
                src={img?.url}
                alt={img?.alt ?? title}
                fill
                priority={i === 0}
                sizes="(min-width:1024px) 55vw, 100vw"
                className="object-cover"
              />
            </div>
          </li>
        ))}
      </ul>
      {slides.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center lg:hidden">
          <div className="glass flex items-center gap-1.5 rounded-full px-3 py-2">
            {slides.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-500 ease-[var(--ease-ios)] ${i === index ? "w-5 bg-snow" : "w-1.5 bg-white/35"}`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
