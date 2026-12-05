"use client";

import { useEffect, useState } from "react";

/**
 * Presence for overlays that animate with CSS *transitions* (not keyframes).
 *
 * `shown` mirrors `open` immediately, so the element's data-shown attribute flips the moment the user acts and the
 * transition retargets from wherever it currently is. Opening and closing again mid-flight therefore reverses
 * smoothly instead of restarting or queuing. `mounted` stays true for `exitMs` after closing so the exit can play,
 * and a reopen inside that window simply cancels the unmount.
 *
 * Feed `mounted` to the Dialog's `open` prop and `shown` to `data-shown`; pair with .ov-* in globals.css.
 */
export function usePresence(open: boolean, exitMs = 320) {
  const [mounted, setMounted] = useState(open);
  // Render-phase sync (React-sanctioned for own state): mount in the same render the overlay opens.
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setMounted(false), exitMs);
    return () => clearTimeout(t);
  }, [open, exitMs]);

  return { mounted: open || mounted, shown: open };
}
