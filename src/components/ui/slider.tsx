"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

type Mode = "box" | "line";

/**
 * A single indicator that glides between items (nav underline, category tabs, option pills).
 *
 * Mark each item with data-slide="<key>", make the root `position: relative` and render <span ref={ind} className="slider …"/>.
 * Position is written straight to the DOM (transform + size), so moving it never re-renders React and the CSS
 * transition (.slider in globals.css) retargets from wherever the indicator is if the user changes their mind mid-glide.
 * `place(key)` previews another item (nav hover); `place(activeKey)` returns.
 */
export function useSlider<T extends HTMLElement>(activeKey: string | null, mode: Mode = "box") {
  const root = useRef<T>(null);
  const ind = useRef<HTMLSpanElement>(null);

  const place = useCallback(
    (key: string | null) => {
      const r = root.current;
      const i = ind.current;
      if (!r || !i) return;
      const el = key == null ? null : Array.from(r.querySelectorAll<HTMLElement>("[data-slide]")).find((n) => n.dataset.slide === key);
      if (!el) {
        i.dataset.ready = "false";
        return;
      }
      const first = i.dataset.ready !== "true";
      const y = mode === "line" ? el.offsetTop + el.offsetHeight - 8 : el.offsetTop;
      i.style.transform = `translate3d(${el.offsetLeft}px, ${y}px, 0)`;
      i.style.width = `${el.offsetWidth}px`;
      i.style.height = mode === "line" ? "1px" : `${el.offsetHeight}px`;
      if (first) {
        void i.offsetWidth; // commit the position with transitions off, then fade in: the first placement never glides from 0,0
        i.dataset.ready = "true";
      }
    },
    [mode],
  );

  useLayoutEffect(() => {
    place(activeKey);
    const r = root.current;
    if (!r || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place(activeKey));
    ro.observe(r);
    return () => ro.disconnect();
  }, [activeKey, place]);

  return { root, ind, place };
}
