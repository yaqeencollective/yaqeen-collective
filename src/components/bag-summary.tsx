"use client";

import { shippingSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/format";
import { Tick } from "./ui/tick";
import { IconCheck } from "./ui/icons";

/** Free-delivery progress: the only "promotion" on the site, and it is functional. The threshold lives in settings, never here. */
export function DeliveryProgress({ subtotal, threshold = shippingSettings().freeThresholdGBP }: { subtotal: number; threshold?: number }) {
  const remaining = Math.max(0, threshold - subtotal);
  const ratio = Math.min(1, subtotal / threshold);
  const unlocked = remaining <= 0;
  return (
    <div>
      <p className="flex min-h-5 items-center gap-2 text-meta text-silver" aria-live="polite">
        {unlocked ? (
          <span key="done" className="animate-swap flex items-center gap-2 font-medium text-white">
            <IconCheck size={15} className="text-gold" /> You&apos;ve unlocked free UK delivery
          </span>
        ) : (
          <span key="more" className="animate-swap">
            Add{" "}
            <Tick n={remaining} className="font-medium text-white">
              {formatMoney({ amount: remaining.toFixed(2), currencyCode: "GBP" })}
            </Tick>{" "}
            for free UK delivery
          </span>
        )}
      </p>
      {/* transform, not width: the fill glides on the compositor and retargets if the bag changes mid-glide */}
      <div className="mt-3 h-[2px] overflow-hidden rounded-full bg-white/12" role="progressbar" aria-label="Progress to free delivery" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
        <div className="h-full origin-left bg-gold transition-transform duration-[600ms] ease-[var(--ease-out)]" style={{ transform: `scaleX(${ratio})` }} />
      </div>
    </div>
  );
}
