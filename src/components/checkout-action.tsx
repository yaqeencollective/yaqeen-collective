"use client";

import { BusyLabel } from "./ui/spinner";
import type { BagItem } from "@/context/bag-context";
import { btn } from "./ui/button";

const SUPPORT = "support@yaqeencollective.com";

/**
 * The primary bag action. With live payments it is the Checkout button. Without them it is an honest
 * "order by email" action that carries the bag contents, so the shopper is never sent to a dead end.
 */
export function CheckoutAction({ live, items, checkout, busy, error, className = "" }: {
  live: boolean; items: BagItem[]; checkout: () => void; busy: boolean; error: string | null; className?: string;
}) {
  if (!live) {
    const lines = items.map((i) => `${i.quantity} x ${i.productTitle}${i.variantTitle ? ` (${i.variantTitle})` : ""}`).join("\n");
    const href = `mailto:${SUPPORT}?subject=${encodeURIComponent("Order enquiry")}&body=${encodeURIComponent(`Hello Yaqeen Collective,\n\nI would like to order:\n${lines}\n`)}`;
    return (
      <div className={className}>
        <p className="mb-3 text-meta leading-snug text-silver">Online checkout is opening soon. Your bag is saved on this device, and you can order by email in the meantime.</p>
        <a href={href} className={btn("primary", "lg", "w-full")}>Email us to order</a>
      </div>
    );
  }
  return (
    <div className={className}>
      {error && <p role="alert" className="mb-3 text-meta text-silver">{error}</p>}
      <button onClick={checkout} disabled={busy} className={btn("primary", "lg", "w-full")}>
        <BusyLabel busy={busy} idle="Checkout" working="Preparing secure checkout…" />
      </button>
    </div>
  );
}
