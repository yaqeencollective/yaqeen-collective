"use client";

import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useSiteFlags } from "@/context/site-flags";
import { CheckoutAction } from "@/components/checkout-action";
import { useState } from "react";
import { DestinationPicker, type PickedDelivery } from "@/components/destination-picker";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "@/components/bag-line";
import { DeliveryProgress } from "@/components/bag-summary";
import { btn } from "@/components/ui/button";

export function ClientCart({ freeThreshold, countries = [] }: { freeThreshold?: number; countries?: { code: string; name: string }[] }) {
  const { state, dispatch } = useBag();
  const { checkoutLive } = useSiteFlags();
  const [picked, setPicked] = useState<PickedDelivery>(null);
  const [code, setCode] = useState("");
  const { checkout, busy, error } = useCheckout(state.items, picked?.destination ?? null, code);
  const hasWinter = state.items.some((i) => i.productHandle === "heavyweight-moroccan-djellaba");
  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";

  if (state.items.length === 0) {
    return (
      <div className="mt-12">
        <p className="t-lead">Nothing in your bag yet.</p>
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
          {picked ? <p className="text-meta text-silver">Free delivery applies to UK orders. Your delivery price abroad is shown below.</p> : <DeliveryProgress subtotal={subtotal} threshold={freeThreshold} />}
        </div>
        <DestinationPicker items={state.items} countries={countries} onChange={setPicked} />
        <dl className="mt-8 space-y-3 text-ui">
          <div className="flex justify-between"><dt className="text-silver">Subtotal</dt><dd className="tabular text-white">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</dd></div>
          <div className="flex justify-between"><dt className="text-silver">Delivery</dt><dd className="tabular text-white">{picked ? formatMoney({ amount: (picked.amountPence / 100).toFixed(2), currencyCode: "GBP" }) : "Calculated at checkout"}</dd></div>
        </dl>
        <div className="mt-6 flex items-baseline justify-between border-t border-line pt-6">
          <span className="text-ui text-silver">Total</span>
          <span className="tabular text-[1.75rem] font-medium tracking-[-0.03em]">{formatMoney({ amount: (subtotal + (picked ? picked.amountPence / 100 : 0)).toFixed(2), currencyCode: currency })}</span>
        </div>
        {hasWinter && (
          <div className="mt-6">
            <label htmlFor="reg-code" className="text-meta text-silver">Registration code (standard price only, not combined with pre-order pricing)</label>
            <input id="reg-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="WINTER-XXXXX-XXXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} className="mt-2 min-h-11 w-full rounded-none border border-line-strong bg-transparent px-3 text-ui text-white placeholder:text-ash" />
          </div>
        )}
        <CheckoutAction live={checkoutLive} items={state.items} checkout={checkout} busy={busy} error={error} className="mt-6" />
        <p className="mt-4 text-center text-meta text-ash">{checkoutLive ? "Secure payment via Stripe · " : ""}14-day returns</p>
      </aside>
    </div>
  );
}
