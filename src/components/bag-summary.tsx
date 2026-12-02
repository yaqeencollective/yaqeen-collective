"use client";

import { formatMoney } from "@/lib/format";
import site from "../../data/site.json";

/** Free-delivery progress — the only "promotion" on the site, and it's functional. */
export function DeliveryProgress({ subtotal }: { subtotal: number }) {
  const threshold = site.shipping.freeThresholdGBP;
  const remaining = Math.max(0, threshold - subtotal);
  const pct = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div className="rounded-2xl bg-charcoal p-4 ring-hair">
      <p className="text-[13px] text-silver">
        {remaining > 0 ? (
          <>
            Add <span className="font-semibold text-snow">{formatMoney({ amount: remaining.toFixed(2), currencyCode: "GBP" })}</span> for free UK delivery
          </>
        ) : (
          <span className="font-medium text-gold">You&apos;ve unlocked free UK delivery</span>
        )}
      </p>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gold transition-[width] duration-700 ease-[var(--ease-ios)]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
