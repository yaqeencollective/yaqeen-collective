"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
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
export function HeroVideo({
  src,
  mobileSrc,
  webmSrc,
  mobileWebmSrc,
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
  poster?: string;
  mobilePoster?: string;
  position: string;
  mobilePosition: string;
  label?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slow = conn?.saveData || (conn?.effectiveType && /^(slow-2g|2g|3g)$/.test(conn.effectiveType));
    if (reduce || slow) setAllowed(false); // eslint-disable-line react-hooks/set-state-in-effect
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
    const apply = () => {
      const want = (mq.matches ? [mobileWebmSrc, mobileSrc] : [webmSrc, src]).filter((u): u is string => !!u);
      if (!want.length || (mq.matches && !mobileSrc && !mobileWebmSrc)) return;
      if (v.currentSrc && want.some((u) => abs(u) === v.currentSrc)) return;
      const playable = want.filter((u) => v.canPlayType(u.endsWith(".webm") ? 'video/webm; codecs="vp9"' : "video/mp4"));
      v.src = playable[0] ?? want[want.length - 1];
      v.load();
      if (!v.dataset.userPaused) v.play().catch(() => {});
    };
    v.addEventListener("loadstart", apply);
    mq.addEventListener("change", apply);
    apply();
    return () => {
      v.removeEventListener("loadstart", apply);
      mq.removeEventListener("change", apply);
    };
  }, [allowed, src, mobileSrc, webmSrc, mobileWebmSrc]);

  const style = { "--pos": position, "--pos-m": mobilePosition } as React.CSSProperties;
  const fit = "object-cover [object-position:var(--pos-m)] landscape:[object-position:var(--pos)]";
  const posterDesktop = poster;
  const posterMobile = mobilePoster ?? poster;

  return (
    <div className="absolute inset-0" style={style}>
      <Placeholder variant="hero" />
      {posterMobile && <Image src={posterMobile} alt="" fill priority quality={90} sizes="100vw" className={`${fit} landscape:hidden`} />}
      {posterDesktop && <Image src={posterDesktop} alt="" fill priority quality={90} sizes="100vw" className={`${fit} hidden landscape:block`} />}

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
          {webmSrc && <source src={webmSrc} type="video/webm" media="(orientation: landscape)" />}
          <source src={src} type="video/mp4" media="(orientation: landscape)" />
        </video>
      )}

      {allowed && (
        <button
          type="button"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            if (v.paused) { delete v.dataset.userPaused; v.play().catch(() => {}); }
            else { v.dataset.userPaused = "1"; v.pause(); }
          }}
          aria-label={playing ? "Pause background video" : "Play background video"}
          className="glass absolute bottom-5 right-[var(--pad)] z-10 hidden h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/25 md:flex"
        >
          {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
        </button>
      )}
    </div>
  );
}
