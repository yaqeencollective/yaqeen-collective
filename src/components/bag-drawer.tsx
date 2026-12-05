"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";
import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useReturnFocus } from "@/lib/use-return-focus";
import { useSiteFlags } from "@/context/site-flags";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "./bag-line";
import { suggestForBag } from "@/lib/look";
import type { CardProduct } from "@/lib/card";
import { SmartImage } from "./ui/smart-image";
import { DeliveryProgress } from "./bag-summary";
import { btn } from "./ui/button";
import { CheckoutAction } from "./checkout-action";
import { IconClose } from "./ui/icons";

/**
 * Bag: bottom sheet on phones (drag the handle down to dismiss, rubber-banded, velocity-aware),
 * right-hand panel on larger screens. Radix Dialog supplies focus trapping, scroll lock and Esc;
 * the drag gesture follows the pointer-event pattern used by iOS-style sheet libraries.
 */
export function BagDrawer({ catalog = [], bestsellers = [] }: { catalog?: CardProduct[]; bestsellers?: string[] }) {
  const { state, dispatch } = useBag();
  const rf = useReturnFocus();
  const { checkoutLive } = useSiteFlags();
  const { checkout, busy, error } = useCheckout(state.items);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; t0: number; dy: number } | null>(null);

  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const qty = state.items.reduce((n, i) => n + i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";
  const close = () => dispatch({ type: "CLOSE" });
  // Smart bag: at most ONE relevant, in-stock, one-tap piece that completes what is already in the bag.
  const suggestion = suggestForBag(state.items.map((i) => i.productHandle), catalog, bestsellers);

  const onDown = (e: React.PointerEvent) => {
    if (window.matchMedia("(min-width: 768px)").matches) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y0: e.clientY, t0: performance.now(), dy: 0 };
    if (sheet.current) sheet.current.style.transition = "none";
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !sheet.current) return;
    const raw = e.clientY - d.y0;
    d.dy = raw > 0 ? raw : raw / 6; // rubber-band when pulling up
    sheet.current.style.translate = `0 ${d.dy}px`;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!d || !el) return;
    const v = d.dy / Math.max(1, performance.now() - d.t0); // px per ms
    el.style.transition = "translate 0.35s var(--ease-ios)";
    if (d.dy > 110 || v > 0.55) {
      el.style.translate = "0 100%";
      setTimeout(() => { close(); el.style.translate = ""; el.style.transition = ""; }, 220);
    } else {
      el.style.translate = "0 0";
      setTimeout(() => { el.style.translate = ""; el.style.transition = ""; }, 360);
    }
  };

  return (
    <Dialog.Root open={state.isOpen} onOpenChange={(o) => dispatch({ type: o ? "OPEN" : "CLOSE" })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dlg-overlay fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content
          ref={sheet}
          aria-describedby={undefined}
          onOpenAutoFocus={rf.remember}
          onCloseAutoFocus={rf.onCloseAutoFocus}
          className="dlg-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border-t border-line bg-[#0a0a0a] md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-none md:border-l md:border-t-0"
        >
          <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="touch-none select-none md:touch-auto">
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 md:hidden" aria-hidden />
            <div className="flex items-center justify-between px-6 pb-3 pt-4 md:pt-6">
              <Dialog.Title className="t-sub text-white">
                Bag{qty > 0 && <span className="tabular ml-2 text-[15px] font-normal text-silver">({qty})</span>}
              </Dialog.Title>
              <Dialog.Close aria-label="Close bag" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10">
                <IconClose size={20} />
              </Dialog.Close>
            </div>
          </div>

          {state.items.length === 0 ? (
            <div className="flex flex-1 flex-col items-start justify-center gap-4 px-6 py-16">
              <p className="t-title">Your bag is empty.</p>
              <Link href="/shop" onClick={close} className={btn("primary", "md", "mt-2")}>Explore the collection</Link>
            </div>
          ) : (
            <>
              <div className="px-6 pb-2 pt-1"><DeliveryProgress subtotal={subtotal} /></div>
              <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-6">
                {state.items.map((item) => (
                  <BagLine key={item.variantId} item={item} dispatch={dispatch} onNavigate={close} />
                ))}
              </ul>
              {suggestion?.quick && (
                <div className="border-t border-line px-6 py-4">
                  <p className="mb-3 text-[12.5px] text-ash">Goes well with your bag</p>
                  <div className="flex items-center gap-4">
                    <Link href={`/products/${suggestion.handle}`} onClick={close} aria-label={suggestion.title} className="relative h-16 w-16 shrink-0 overflow-hidden bg-obsidian">
                      <SmartImage src={suggestion.image?.url} alt="" fill sizes="64px" className="object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-white">{suggestion.title}</p>
                      <p className="tabular text-[13px] text-silver">{suggestion.priceLabel}</p>
                    </div>
                    <button type="button" onClick={() => suggestion.quick && dispatch({ type: "ADD", item: suggestion.quick })} className={btn("outline", "sm", "min-h-11")}>Add</button>
                  </div>
                </div>
              )}
              <div className="safe-bottom border-t border-line px-6 pb-6 pt-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[15px] text-silver">Subtotal</span>
                  <span className="tabular text-[1.25rem] font-medium tracking-[-0.02em] text-white">
                    {formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-ash">Delivery and taxes are calculated at checkout.</p>
                <CheckoutAction live={checkoutLive} items={state.items} checkout={checkout} busy={busy} error={error} className="mt-4" />
                <div className="mt-4 flex items-center justify-between text-[12.5px] text-ash">
                  <span>{checkoutLive ? "Secure payment via Stripe" : "14-day returns on unworn items"}</span>
                  <Link href="/cart" onClick={close} className="-my-3 inline-flex min-h-11 items-center text-silver underline-offset-4 hover:text-white hover:underline">View full bag</Link>
                </div>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
