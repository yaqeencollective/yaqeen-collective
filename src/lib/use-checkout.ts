"use client";

import { useState } from "react";
import type { BagItem } from "@/context/bag-context";
import { track } from "@/components/analytics";

/** Sends the bag to the server, which re-prices every line and returns a Stripe Checkout URL. */
export function useCheckout(items: BagItem[]) {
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
        body: JSON.stringify({ items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })) }),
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
