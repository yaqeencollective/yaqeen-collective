"use client";

import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "@/components/bag-line";
import { DeliveryProgress } from "@/components/bag-summary";
import { Placeholder } from "@/components/ui/placeholder";
import { btn } from "@/components/ui/button";

export function ClientCart() {
  const { state, dispatch } = useBag();
  const { checkout, busy, error } = useCheckout(state.items);
  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";

  if (state.items.length === 0) {
    return (
      <div className="relative mt-14 overflow-hidden rounded-[2rem] bg-charcoal px-6 py-24 text-center ring-hair">
        <Placeholder variant="hero" />
        <div className="relative">
          <p className="headline text-2xl">Your bag is empty</p>
          <p className="mx-auto mt-3 max-w-xs text-silver">Pieces chosen for quality, modesty and purpose are waiting.</p>
          <Link href="/shop" className={btn("primary", "lg", "mt-8")}>Explore the collection</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-12 lg:grid lg:grid-cols-[1fr_400px] lg:items-start lg:gap-16">
      <ul className="divide-y divide-line border-y border-line">
        {state.items.map((item) => (
          <BagLine key={item.variantId} item={item} dispatch={dispatch} size="lg" />
        ))}
      </ul>

      <aside className="sheen mt-10 rounded-[2rem] bg-charcoal p-6 ring-hair sm:p-8 lg:sticky lg:top-28 lg:mt-0">
        <h2 className="headline text-xl">Summary</h2>
        <div className="mt-6">
          <DeliveryProgress subtotal={subtotal} />
        </div>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between"><dt className="text-silver">Subtotal</dt><dd className="tabular text-snow">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</dd></div>
          <div className="flex justify-between"><dt className="text-silver">Delivery</dt><dd className="text-snow">Calculated at checkout</dd></div>
        </dl>
        <div className="mt-6 flex items-baseline justify-between border-t border-line pt-6">
          <span className="text-silver">Total</span>
          <span className="display tabular text-3xl">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</span>
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
        <button onClick={checkout} disabled={busy} className={btn("primary", "lg", "mt-6 w-full")}>
          {busy ? "Preparing secure checkout…" : "Checkout"}
        </button>
        <p className="mt-4 text-center text-xs text-ash">Secure payment via Stripe · 14-day returns</p>
      </aside>
    </div>
  );
}
