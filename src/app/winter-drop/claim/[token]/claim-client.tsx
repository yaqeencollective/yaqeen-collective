"use client";

import { useState } from "react";
import { btn } from "@/components/ui/button";
import { BusyLabel } from "@/components/ui/spinner";

/** The purchase itself is created by /api/checkout, which re-checks the link, the price, the stock and every other rule. */
export function ClaimClient({ token, colour, size, priceLabel, handle }: { token: string; colour: string; size: string; priceLabel: string; handle: string }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    try {
      const v = await fetch(`/api/winter-drop/variant?handle=${encodeURIComponent(handle)}&colour=${encodeURIComponent(colour)}&size=${encodeURIComponent(size)}`).then((r) => r.json());
      if (!v.variantId) { setErr(v.error ?? "We could not find your size and colour. Please reply to our email."); setBusy(false); return; }
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ variantId: v.variantId, quantity: 1 }], earlyAccess: token }) });
      const d = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (d.url) { window.location.href = d.url; return; }
      setErr(d.error ?? "Checkout is unavailable right now.");
    } catch { setErr("Connection problem. Please try again."); }
    setBusy(false);
  }
  return (
    <div className="mt-8 grid gap-6">
      <p className="t-lead">One Moroccan hooded djellaba{colour ? `, ${colour}` : ""}{size ? `, size ${size}` : ""}, at your exclusive introductory price{priceLabel ? ` of ${priceLabel}` : ""}. This link is for you alone and works once.</p>
      <div><button onClick={go} disabled={busy} className={btn("primary", "lg", "w-full")}><BusyLabel busy={busy} idle="Continue to secure checkout" working="Preparing checkout…" /></button>
        <p role="alert" className={`mt-3 text-meta ${err ? "text-white" : "sr-only"}`}>{err}</p></div>
    </div>
  );
}
