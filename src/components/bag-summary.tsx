"use client";

import { shippingSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/format";

/** Free-delivery progress — the only "promotion" on the site, and it's functional. */
export function DeliveryProgress({ subtotal }: { subtotal: number }) {
  const threshold = shippingSettings().freeThresholdGBP;
  const remaining = Math.max(0, threshold - subtotal);
  const pct = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div>
      <p className="text-[13.5px] text-silver">
        {remaining > 0 ? (
          <>
            Add <span className="font-medium text-white">{formatMoney({ amount: remaining.toFixed(2), currencyCode: "GBP" })}</span> for free UK delivery
          </>
        ) : (
          <span className="font-medium text-white">You&apos;ve unlocked free UK delivery</span>
        )}
      </p>
      <div className="mt-3 h-px overflow-hidden bg-white/15">
        <div className="h-full bg-gold transition-[width] duration-700 ease-[var(--ease-ios)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
