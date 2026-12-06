"use client";

import { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconPause, IconPlay } from "./icons";
import { Placeholder } from "./placeholder";

/**
 * Cinematic background video.
 *  • Separate landscape / portrait cuts, chosen by the SHAPE of the screen (orientation), not a width breakpoint, so a phone in
 *    "desktop site" mode, a portrait tablet or a narrow window still gets the portrait cut that keeps the model in frame.
 *    `<source media>` is declarative but not honoured by every browser, so a small effect enforces the same choice.
 *  • Crisp poster underneath (also the permanent fallback if the video can't or shouldn't play).
 *  • Muted, looped, inline autoplay; falls back to the poster for reduced-motion, Data Saver
 *    and slow (≤3G) connections. A pause control satisfies WCAG 2.2.2.
 */
const UHD_MIN_WIDTH = 2200;

export function HeroVideo({
  src,
  mobileSrc,
  webmSrc,
  mobileWebmSrc,
  src4k,
  webm4kSrc,
  poster,
  mobilePoster,
  position,
  mobilePosition,
  label,
}: {
  src: string;
  mobileSrc?: string;
  webmSrc?: string;
  mobileWebmSrc?: string;
  /** Genuine 4K cuts for very large landscape screens (2200px+). Absent until a real 4K master exists. */
  src4k?: string;
  webm4kSrc?: string;
  poster?: string;
  mobilePoster?: string;
  position: string;
  mobilePosition: string;
  label?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [controls, setControls] = useState<HTMLElement | null>(null); // the layer above the scrims where the section reserves room for the control
  const optedIn = useRef(false); // the visitor pressed Play themselves: that overrides reduced-motion / Data Saver holding the video back

  useEffect(() => {
    setControls(document.getElementById("hero-controls")); // eslint-disable-line react-hooks/set-state-in-effect
    if (optedIn.current) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slow = conn?.saveData || (conn?.effectiveType && /^(slow-2g|2g|3g)$/.test(conn.effectiveType));
    if (reduce || slow) setAllowed(false);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !allowed) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    v.addEventListener("playing", on);
    v.addEventListener("pause", off);
    if (!v.paused) on();
    else v.play().catch(() => {});
    return () => {
      v.removeEventListener("playing", on);
      v.removeEventListener("pause", off);
    };
  }, [allowed]);

  // The hero is pinned while the page slides over it: once it is fully covered, stop decoding video nobody can see.
  useEffect(() => {
    const v = ref.current;
    if (!v || !allowed) return;
    let covered = false;
    const onScroll = () => {
      const now = window.scrollY > window.innerHeight * 1.05;
      if (now === covered) return;
      covered = now;
      if (covered) v.pause();
      else if (!v.dataset.userPaused) v.play().catch(() => {});
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [allowed]);

  // Enforce the orientation choice when the browser ignored `<source media>` (it is unreliable on video) and follow rotation.
  useEffect(() => {
    const v = ref.current;
    if (!v || !allowed) return;
    const mq = window.matchMedia("(orientation: portrait)");
    const abs = (u: string) => new URL(u, location.href).href;
    const failed = new Set<string>(); // files this browser could not load or decode: never retried, the next rendition is used instead
    const apply = () => {
      const uhd = !mq.matches && window.innerWidth >= UHD_MIN_WIDTH;
      const want = (mq.matches ? [mobileWebmSrc, mobileSrc] : uhd ? [webm4kSrc, src4k, webmSrc, src] : [webmSrc, src]).filter((u): u is string => !!u && !failed.has(abs(u)));
      if (!want.length || (mq.matches && !mobileSrc && !mobileWebmSrc)) return;
      if (v.currentSrc && want.some((u) => abs(u) === v.currentSrc)) return;
      const playable = want.filter((u) => v.canPlayType(u.endsWith(".webm") ? 'video/webm; codecs="vp9"' : "video/mp4"));
      v.src = playable[0] ?? want[want.length - 1];
      v.load();
      if (!v.dataset.userPaused) v.play().catch(() => {});
    };
    // `error` does not bubble from <source>, so listen in the capture phase. A browser that reports it can play WebM and then cannot
    // (older Safari, no hardware VP9) falls through to the MP4 instead of showing a dead poster.
    const onError = (e: Event) => {
      const t = e.target as HTMLMediaElement | HTMLSourceElement;
      const u = (t as HTMLMediaElement).currentSrc || t.getAttribute("src");
      if (u) failed.add(abs(u));
      apply();
    };
    v.addEventListener("loadstart", apply);
    v.addEventListener("error", onError, true);
    mq.addEventListener("change", apply);
    apply();
    return () => {
      v.removeEventListener("loadstart", apply);
      v.removeEventListener("error", onError, true);
      mq.removeEventListener("change", apply);
    };
  }, [allowed, src, mobileSrc, webmSrc, mobileWebmSrc, src4k, webm4kSrc]);

  // Always available, on phones too: iPhone Low Power Mode blocks autoplay, and Reduce Motion / Data Saver hold the video back.
  // Pressing Play is the visitor's own choice, so it starts the video in every one of those cases (WCAG 2.2.2).
  const controlButton = (
    <button
        type="button"
        onClick={() => {
          const v = ref.current;
          if (!allowed) { optedIn.current = true; setAllowed(true); return; } // mounts the video; its effect starts playback
          if (!v) return;
          if (v.paused) { delete v.dataset.userPaused; v.play().catch(() => {}); }
          else { v.dataset.userPaused = "1"; v.pause(); }
        }}
        aria-label={allowed && playing ? "Pause background video" : "Play background video"}
        className="glass pointer-events-auto absolute right-[var(--pad)] flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/25 bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        {allowed && playing ? <IconPause size={14} /> : <IconPlay size={14} />}
      </button>
  );

  const style = { "--pos": position, "--pos-m": mobilePosition } as React.CSSProperties;
  const fit = "object-cover [object-position:var(--pos-m)] landscape:[object-position:var(--pos)]";
  const posterDesktop = poster;
  const posterMobile = mobilePoster ?? poster;
  const art = { alt: "", fill: true, quality: 90, sizes: "100vw" } as const;
  const posterSources = {
    mobileProps: posterMobile ? getImageProps({ ...art, src: posterMobile }).props : undefined,
    desktop: posterDesktop ? getImageProps({ ...art, src: posterDesktop }).props.srcSet : undefined,
  };

  return (
    <div className="absolute inset-0" style={style}>
      <Placeholder variant="hero" />
      {posterMobile && (
        <picture>
          {/* One poster per orientation, chosen by the browser: a phone no longer downloads the desktop frame as well. */}
          {posterDesktop && <source media="(orientation: landscape)" srcSet={posterSources.desktop} sizes="100vw" />}
          <img {...posterSources.mobileProps!} alt="" className={fit} fetchPriority="high" loading="eager" decoding="async" />
        </picture>
      )}

      {allowed && (
        <video
          ref={ref}
          className={`absolute inset-0 h-full w-full ${fit} transition-opacity duration-1000 ease-[var(--ease-out)] ${playing ? "opacity-100" : "opacity-0"}`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-label={label}
          aria-hidden={label ? undefined : true}
        >
          {mobileWebmSrc && <source src={mobileWebmSrc} type="video/webm" media="(orientation: portrait)" />}
          {mobileSrc && <source src={mobileSrc} type="video/mp4" media="(orientation: portrait)" />}
          {webm4kSrc && <source src={webm4kSrc} type="video/webm" media={`(orientation: landscape) and (min-width: ${UHD_MIN_WIDTH}px)`} />}
          {src4k && <source src={src4k} type="video/mp4" media={`(orientation: landscape) and (min-width: ${UHD_MIN_WIDTH}px)`} />}
          {webmSrc && <source src={webmSrc} type="video/webm" media="(orientation: landscape)" />}
          <source src={src} type="video/mp4" media="(orientation: landscape)" />
        </video>
      )}

      {controls && createPortal(controlButton, controls)}
    </div>
  );
}
