"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { popupBlockedPath, popupCopy, popupCtaHref, popupDue, type PopupConfig, type PopupMemory } from "@/lib/popup";
import { btn } from "./ui/button";
import { IconClose } from "./ui/icons";

const store = (campaign: string) => `yq-popup:${campaign}`;
const read = (campaign: string): PopupMemory | null => { try { const v = localStorage.getItem(store(campaign)); return v ? (JSON.parse(v) as PopupMemory) : null; } catch { return null; } };
const write = (campaign: string, patch: PopupMemory) => { try { localStorage.setItem(store(campaign), JSON.stringify({ ...(read(campaign) ?? {}), ...patch })); } catch { /* storage unavailable (some in-app browsers): the session flag still prevents repeats */ } };
const track = (campaign: string, kind: "impression" | "dismiss" | "details_click") => { try { const q = new URLSearchParams(location.search); void fetch("/api/popup/event", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ campaign, kind, source: q.get("utm_source") ?? q.get("source") ?? "" }) }); } catch { /* tracking never blocks the visitor */ } };
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The invitation itself. Type only: the Arabic mark, a two-line headline that reveals line by line, one gold line, one white button.
 * Shared by the live pop-up and the admin preview, so what is edited is exactly what visitors see.
 */
export function PopupCard({ cfg, onClose, onCta, onDetails, titleId = "yq-popup-title", closeRef }: { cfg: PopupConfig; onClose: () => void; onCta?: () => void; onDetails?: () => void; titleId?: string; closeRef?: React.Ref<HTMLButtonElement> }) {
  const copy = popupCopy(cfg); const href = copy.ctaKind === "details" ? cfg.detailsHref : popupCtaHref(cfg);
  const lines = copy.headline.split("\n").map((l) => l.trim()).filter(Boolean); const step = (i: number) => ({ ["--i" as string]: i }) as React.CSSProperties;
  return (
    <div className="yq-pop-card relative w-full bg-black text-white">
      <div className="flex items-center justify-between px-6 pt-5 sm:px-8 sm:pt-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-email-gold.png" alt="Yaqeen" width={30} height={34} className="yq-pop-in h-[34px] w-auto" style={step(0)} />
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="press -mr-3 flex h-11 w-11 items-center justify-center rounded-full text-white/60 transition-colors duration-[var(--dur-hover)] hover:text-white"><IconClose size={20} /></button>
      </div>
      <div className="px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        <h2 id={titleId} className="text-[clamp(2.1rem,9.4vw,2.7rem)] font-[620] leading-[1.02] tracking-[-0.042em]">
          {lines.map((l, i) => <span key={i} className="block overflow-hidden pb-[0.08em]"><span className="yq-pop-line block" style={step(i)}>{l}</span></span>)}
        </h2>
        {copy.unlock && <p className="yq-pop-in mt-4 text-[0.95rem] font-medium tracking-[-0.011em] text-[#C2A15B]" style={step(lines.length + 1)}>{copy.unlock}</p>}
        {cfg.supportLine && <p className="yq-pop-in mt-1.5 max-w-[32ch] text-balance text-[0.95rem] leading-[1.45] tracking-[-0.011em] text-white/55" style={step(lines.length + 2)}>{cfg.supportLine}</p>}
        <div className="yq-pop-in mt-6" style={step(lines.length + 3)}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href={href} onClick={onCta} className={btn("primary", "lg", "w-full")}>{copy.cta}<span aria-hidden>→</span></a>
          <div className="mt-1.5 flex items-center justify-center text-[0.9rem] text-white/55">
            {cfg.detailsLabel && copy.ctaKind === "primary" && <><Link href={cfg.detailsHref} onClick={onDetails} className="press flex min-h-11 items-center px-3 text-white/75 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white">{cfg.detailsLabel}</Link><span aria-hidden className="text-white/25">·</span></>}
            <button type="button" onClick={onClose} className="press min-h-11 px-3 transition-colors duration-[var(--dur-hover)] hover:text-white">{cfg.laterLabel}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Welcome pop-up. Appears once the visitor has stayed `delaySeconds` or scrolled `scrollPercent` (whichever comes first); never on checkout or the bag; never again for
 *  `dismissDays` after a dismissal (or `clickedDays` after the join tap). Mobile: a bottom sheet you can swipe away. Desktop: a centred modal. Asks for no account and no email. */
export function WelcomePopup({ config }: { config: PopupConfig }) {
  const path = usePathname(); const [state, setState] = useState<"closed" | "open" | "closing">("closed"); const closeRef = useRef<HTMLButtonElement>(null); const sheet = useRef<HTMLDivElement>(null);
  const shown = useRef(false); const returnTo = useRef<HTMLElement | null>(null); const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const blocked = popupBlockedPath(path, config.quietPaths);
  useEffect(() => { document.documentElement.dataset.welcomePopup = "on"; return () => { delete document.documentElement.dataset.welcomePopup; }; }, []);
  useEffect(() => {
    if (blocked || shown.current) return;
    try { if (sessionStorage.getItem(`yq-popup-s:${config.campaign}`)) return; } catch { /* ignore */ }
    if (!popupDue(read(config.campaign), Date.now(), config)) return;
    let fired = false; const fire = () => {
      if (fired || shown.current || document.visibilityState === "hidden") return; fired = true; shown.current = true;
      returnTo.current = document.activeElement as HTMLElement | null; setState("open"); write(config.campaign, { shownAt: Date.now() });
      try { sessionStorage.setItem(`yq-popup-s:${config.campaign}`, "1"); } catch { /* ignore */ }
      track(config.campaign, "impression");
    };
    const t = window.setTimeout(fire, config.delaySeconds * 1000);
    const onScroll = () => { const d = document.documentElement; if (config.scrollPercent > 0 && (window.scrollY / Math.max(1, d.scrollHeight - window.innerHeight)) * 100 >= config.scrollPercent) fire(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener("scroll", onScroll); };
  }, [blocked, config]);
  const close = useCallback((remember: boolean) => {
    if (remember) { write(config.campaign, { dismissedAt: Date.now() }); track(config.campaign, "dismiss"); }
    if (reduced()) { setState("closed"); returnTo.current?.focus?.(); return; }
    setState("closing"); window.setTimeout(() => { setState("closed"); returnTo.current?.focus?.(); }, 300);
  }, [config.campaign]);
  const dismiss = useCallback(() => close(true), [close]);
  useEffect(() => { if (state === "open" && blocked) setState("closed"); }, [state, blocked]);   // never interrupt buying: a route change into checkout or the bag removes it without counting as a dismissal
  useEffect(() => {
    if (state !== "open") return; closeRef.current?.focus({ preventScroll: true });
    const fine = window.matchMedia("(pointer: fine)").matches; const prev = document.documentElement.style.overflow; if (fine) document.documentElement.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { dismiss(); return; }
      if (e.key !== "Tab") return; const box = document.getElementById("yq-popup"); const f = box ? Array.from(box.querySelectorAll<HTMLElement>("a[href],button")) : []; if (!f.length) return;
      const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key); return () => { document.removeEventListener("keydown", key); document.documentElement.style.overflow = prev; };
  }, [state, dismiss]);
  // Swipe down to dismiss on a phone, like a native sheet. Touch events are used because they behave the same in the Instagram and TikTok in-app browsers.
  const touch = { onTouchStart: (e: React.TouchEvent) => { if (window.innerWidth >= 640) return; drag.current = { y: e.touches[0].clientY, t: performance.now(), dy: 0 }; },
    onTouchMove: (e: React.TouchEvent) => { const d = drag.current; if (!d || !sheet.current) return; d.dy = Math.max(0, e.touches[0].clientY - d.y); sheet.current.style.transition = "none"; sheet.current.style.transform = `translate3d(0, ${d.dy}px, 0)`; },
    onTouchEnd: () => { const d = drag.current; drag.current = null; if (!d || !sheet.current) return; const fast = d.dy / Math.max(1, performance.now() - d.t) > 0.5;
      if (d.dy > 90 || (fast && d.dy > 30)) { sheet.current.style.transition = "transform 240ms var(--ease-drawer), opacity 240ms"; sheet.current.style.transform = "translate3d(0, 100%, 0)"; sheet.current.style.opacity = "0"; dismiss(); }
      else { sheet.current.style.transition = "transform 320ms var(--ease-drawer)"; sheet.current.style.transform = ""; } } };
  if (state === "closed" || blocked) return null;
  return (
    <div id="yq-popup" data-state={state} role="dialog" aria-modal="true" aria-labelledby="yq-popup-title" className="yq-pop-root fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div className="yq-pop-backdrop absolute inset-0 bg-black/75" onClick={dismiss} aria-hidden />
      <div ref={sheet} className="yq-pop-sheet relative w-full sm:max-w-[26rem]" {...touch}>
        <PopupCard cfg={config} onClose={dismiss} closeRef={closeRef}
          onCta={() => write(config.campaign, { clickedAt: Date.now() })}
          onDetails={() => { write(config.campaign, { dismissedAt: Date.now() }); track(config.campaign, "details_click"); }} />
      </div>
    </div>
  );
}
