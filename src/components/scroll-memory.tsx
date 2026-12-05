"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Back and forward return to exactly where the shopper was (pixel scroll per URL, in memory for the session).
 * Next.js scrolls a traversal to the top, which loses the place in a long collection. Here:
 * - the position is read at the moment a link is clicked (capture phase, before Next scrolls to the top) and recording pauses briefly;
 * - a route change that did not follow a click, submit or Enter is a history traversal (Next commits it before `popstate` listeners
 *   can run, so the event cannot be used), and its saved position is re-applied in the layout effect of that commit, so the first
 *   frame of the returning page is already in the right place (no flash of the top).
 * Forward navigations are untouched (they start at the top).
 */
const FORWARD_WINDOW_MS = 1500;

export function ScrollMemory() {
  const pathname = usePathname();
  const saved = useRef(new Map<string, number>());
  const forwardAt = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    try { history.scrollRestoration = "manual"; } catch { /* some embedded browsers forbid it */ }
    const key = () => location.pathname + location.search;
    let raf = 0;
    let frozen = 0;
    const onScroll = () => {
      if (frozen) return; // a link click is leaving this page: Next scrolls to the top, which must not overwrite the place we are leaving
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => saved.current.set(key(), window.scrollY));
    };
    const leaving = () => {
      cancelAnimationFrame(raf);
      saved.current.set(key(), window.scrollY);
      forwardAt.current = performance.now();
      window.clearTimeout(frozen);
      frozen = window.setTimeout(() => { frozen = 0; }, FORWARD_WINDOW_MS);
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || a.target === "_blank") return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      leaving();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target instanceof HTMLAnchorElement)) leaving(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", leaving, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(frozen);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", leaving, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    const fwd = forwardAt.current;
    forwardAt.current = 0; // consumed by the route change it started
    if (fwd && performance.now() - fwd < FORWARD_WINDOW_MS) return; // a forward navigation
    const y = saved.current.get(location.pathname + location.search);
    if (y == null) return;
    window.scrollTo({ top: y, behavior: "instant" });
    // images and fonts can settle after the commit: hold the position for a moment unless the shopper scrolls
    let tries = 0;
    let moved = false;
    const stop = () => { moved = true; };
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("touchstart", stop, { once: true, passive: true });
    const id = window.setInterval(() => {
      if (moved || Math.abs(window.scrollY - y) < 2 || ++tries > 10) window.clearInterval(id);
      else window.scrollTo({ top: y, behavior: "instant" });
    }, 60);
    return () => window.clearInterval(id);
  }, [pathname]);

  return null;
}
