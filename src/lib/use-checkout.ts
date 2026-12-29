"use client";

import { useState } from "react";
import type { BagItem } from "@/context/bag-context";
import { consentedAttribution, track } from "@/components/analytics";
import { splitBag } from "@/lib/gifts/bag";
import { REF_KEY, freshRef } from "@/lib/referral";

function storedRef() {
  try { return freshRef(JSON.parse(localStorage.getItem(REF_KEY) ?? "null"), Date.now()); } catch { return null; }
}

/** Sends the bag to the server, which re-prices every line and returns a Stripe Checkout URL. */
export type Destination = { country: string; service: string } | null;
export function useCheckout(items: BagItem[], destination: Destination = null, discountCode = "") {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkout() {
    if (!items.length || busy) return;
    setBusy(true);
    setError(null);
    track("checkout_start", { valuePence: Math.round(items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0) * 100) });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...splitBag(items), ref: storedRef(), attribution: consentedAttribution(), ...(destination && { destination }), ...(discountCode.trim() && { discountCode: discountCode.trim() }) }),
      });
      const data: { url?: string; error?: string } = await res.json().catch(() => ({}));
      if (data.url) {
        window.location.href = data.url;
        return; // keep the button busy while the browser navigates
      }
      setError(data.error ?? "Checkout is unavailable right now. Please try again shortly.");
    } catch {
      setError("We couldn't reach checkout. Check your connection and try again.");
    }
    setBusy(false);
  }
  return { checkout, busy, error };
}
