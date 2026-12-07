"use client";

import { useEffect } from "react";
import { REF_KEY, parseRefCode } from "@/lib/referral";

/** Remembers a creator code from `?ref=` for 30 days, in this browser only, so checkout can credit the creator. No cookie, no tracking id, and it never changes a price. */
export function ReferralCapture() {
  useEffect(() => {
    try {
      const code = parseRefCode(new URLSearchParams(window.location.search).get("ref"));
      if (code) localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));
    } catch { /* storage unavailable: the visit simply is not credited */ }
  }, []);
  return null;
}
