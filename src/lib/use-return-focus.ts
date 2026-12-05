"use client";

import { useRef } from "react";

/**
 * Radix returns focus to a Dialog.Trigger, but our overlays are opened from state (header buttons, quick-add,
 * keyboard). Remember what had focus when the overlay opened and give it back on close (WCAG 2.4.3 focus order).
 */
export function useReturnFocus() {
  const from = useRef<HTMLElement | null>(null);
  return {
    remember: () => { from.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; },
    onCloseAutoFocus: (e: Event) => {
      const el = from.current;
      if (el && el.isConnected) { e.preventDefault(); el.focus({ preventScroll: true }); }
      from.current = null;
    },
  };
}
