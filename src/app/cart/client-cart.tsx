"use client";

import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useSiteFlags } from "@/context/site-flags";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "@/components/bag-line";
import { DeliveryProgress } from "@/components/bag-summary";
import { btn } from "@/components/ui/button";

export function ClientCart() {
  const { state, dispatch } = useBag();
  const { checkoutLive } = useSiteFlags();
  const { checkout, busy, error } = useCheckout(state.items);
  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";

  if (state.items.length === 0) {
    return (
      <div className="mt-12">
        <p className="t-lead max-w-sm">Pieces chosen for quality, modesty and purpose are waiting.</p>
        <Link href="/shop" className={btn("primary", "lg", "mt-8")}>Explore the collection</Link>
      </div>
    );
  }

  return (
    <div className="mt-10 lg:grid lg:grid-cols-[1fr_380px] lg:items-start lg:gap-24">
      <ul className="divide-y divide-line border-y border-line">
        {state.items.map((item) => (
          <BagLine key={item.variantId} item={item} dispatch={dispatch} size="lg" />
        ))}
      </ul>

      <aside className="mt-10 lg:sticky lg:top-[calc(var(--bar-h)+2rem)] lg:mt-0">
        <h2 className="t-sub">Summary</h2>
        <div className="mt-6">
          <DeliveryProgress subtotal={subtotal} />
        </div>
        <dl className="mt-8 space-y-3 text-[15px]">
          <div className="flex justify-between"><dt className="text-silver">Subtotal</dt><dd className="tabular text-white">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</dd></div>
          <div className="flex justify-between"><dt className="text-silver">Delivery</dt><dd className="text-white">Calculated at checkout</dd></div>
        </dl>
        <div className="mt-6 flex items-baseline justify-between border-t border-line pt-6">
          <span className="text-[15px] text-silver">Total</span>
          <span className="tabular text-[1.75rem] font-medium tracking-[-0.03em]">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</span>
        </div>
        {error && <p role="alert" className="mt-4 text-[13px] text-red-300">{error}</p>}
        <button onClick={checkout} disabled={busy} className={btn("primary", "lg", "mt-6 w-full")}>
          {busy ? "Preparing secure checkout…" : "Checkout"}
        </button>
        <p className="mt-4 text-center text-[12.5px] text-ash">{checkoutLive ? "Secure payment via Stripe · " : ""}14-day returns</p>
      </aside>
    </div>
  );
}
