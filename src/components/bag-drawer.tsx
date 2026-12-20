"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useReturnFocus } from "@/lib/use-return-focus";
import { usePresence } from "@/lib/use-presence";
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
import { Tick } from "./ui/tick";
import { Mark } from "./logo";
import { IconClose } from "./ui/icons";

const EMPTY_LINKS = [
  { label: "Shemaghs", href: "/collections/signature-shemaghs" },
  { label: "Thobes", href: "/collections/saudi-thobes" },
  { label: "Kufis", href: "/collections/kufis" },
];

/**
 * The bag. A bottom sheet on phones, a right-hand panel from 768px.
 *  - Springs in (restrained: ~4% overshoot, with a bleed so it never shows a gap), leaves with a quick ease-out.
 *  - Driven by transitions on [data-shown] through usePresence, so open-then-close in a heartbeat reverses from where it is.
 *  - Phone: drag the handle (pointer capture, rubber-banded, velocity-aware); Esc and the close button are the non-gesture routes.
 *  - Radix Dialog supplies the focus trap, scroll lock and aria; focus returns to whatever opened it.
 */
export function BagDrawer({ catalog = [], bestsellers = [], freeThreshold, international = false }: { catalog?: CardProduct[]; bestsellers?: string[]; freeThreshold?: number; international?: boolean }) {
  const { state, dispatch } = useBag();
  const rf = useReturnFocus();
  const { checkoutLive } = useSiteFlags();
  const { checkout, busy, error } = useCheckout(state.items);
  const pres = usePresence(state.isOpen, 240);
  const sheet = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  // y0/dy: finger offset; ly/lt/v: the last two samples, so release velocity is what the finger was doing at the end, not the average
  const drag = useRef<{ y0: number; dy: number; ly: number; lt: number; v: number; handle: boolean } | null>(null);

  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const qty = state.items.reduce((n, i) => n + i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";
  const close = () => dispatch({ type: "CLOSE" });
  // Smart bag: at most ONE relevant, in-stock, one-tap piece that completes what is already in the bag.
  const suggestion = suggestForBag(state.items.map((i) => i.productHandle), catalog, bestsellers);

  // A drag that dismissed the sheet leaves an inline offset; clear it if the bag is reopened before it unmounted.
  useEffect(() => {
    if (state.isOpen && sheet.current) sheet.current.style.translate = "";
    if (state.isOpen && veil.current) veil.current.style.opacity = "";
  }, [state.isOpen]);

  const onDown = (e: React.PointerEvent) => {
    if (window.matchMedia("(min-width: 768px)").matches || drag.current) return;
    const t = e.target as HTMLElement;
    if (t.closest("[data-nodrag]")) return; // the close button keeps its own tap (pointer capture would swallow the click)
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y0: e.clientY, dy: 0, ly: e.clientY, lt: performance.now(), v: 0, handle: !!t.closest("[data-handle]") };
    if (sheet.current) sheet.current.style.transition = "none";
    if (veil.current) veil.current.style.transition = "none";
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !sheet.current) return;
    const raw = e.clientY - d.y0;
    d.dy = raw > 0 ? raw : raw / 6; // friction instead of a wall when pulling up
    const now = performance.now();
    if (now - d.lt > 8) {
      d.v = d.v * 0.4 + ((e.clientY - d.ly) / (now - d.lt)) * 0.6; // smoothed px/ms
      d.ly = e.clientY;
      d.lt = now;
    }
    sheet.current.style.translate = `0 ${d.dy}px`;
    // the backdrop lets go as the sheet does, so the drag feels connected to the page behind it
    if (veil.current) veil.current.style.opacity = String(Math.max(0, 1 - Math.max(0, d.dy) / (sheet.current.offsetHeight * 0.85)));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!d || !el) return;
    el.style.transition = ""; // hand control back to the stylesheet's spring
    if (veil.current) veil.current.style.transition = "";
    if (d.handle && Math.abs(d.dy) < 6) return close(); // a tap on the handle closes it (the drag's accessible twin)
    const projected = d.dy + d.v * 140; // where the finger's momentum would carry the sheet
    if (d.dy > 110 || d.v > 0.5 || (d.dy > 40 && projected > el.offsetHeight * 0.45)) {
      if (veil.current) veil.current.style.opacity = "0";
      close(); // exit continues downward from the finger's position
    } else {
      el.style.translate = "";
      if (veil.current) veil.current.style.opacity = "";
    }
  };

  return (
    <Dialog.Root open={pres.mounted} onOpenChange={(o) => dispatch({ type: o ? "OPEN" : "CLOSE" })}>
      <Dialog.Portal>
        <Dialog.Overlay ref={veil} data-shown={pres.shown} className="ov-fade fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content
          ref={sheet}
          data-shown={pres.shown}
          aria-describedby={undefined}
          onOpenAutoFocus={rf.remember}
          onCloseAutoFocus={rf.onCloseAutoFocus}
          className="ov-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[var(--radius-sheet)] border-t border-line bg-[#0a0a0a] md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-none md:border-l md:border-t-0"
        >
          <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="touch-none select-none md:touch-auto">
            <button
              type="button"
              data-handle
              aria-label="Dismiss bag"
              onClick={(e) => e.detail === 0 && close()} /* keyboard and assistive tech; a pointer tap is handled in onUp */
              className="mx-auto -mb-4 flex h-11 w-24 items-center justify-center md:hidden" /* 44px hit area; the negative margin keeps the header where it was */
            >
              <span className="h-1 w-10 rounded-full bg-white/20" aria-hidden />
            </button>
            <div className="flex items-center justify-between px-6 pb-3 pt-4 md:pt-6">
              <Dialog.Title className="t-sub flex items-baseline text-white">
                Bag
                {qty > 0 && (
                  <span className="tabular ml-2 text-ui font-normal text-silver">
                    (<Tick n={qty}>{qty}</Tick>)
                  </span>
                )}
              </Dialog.Title>
              <Dialog.Close data-nodrag aria-label="Close bag" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10">
                <IconClose size={20} />
              </Dialog.Close>
            </div>
          </div>

          {state.items.length === 0 ? (
            <div className="animate-swap flex flex-1 flex-col items-start justify-center gap-5 px-6 py-14">
              <Mark className="h-14 !bg-white/25" />
              <div>
                <p className="t-title">Your bag is empty.</p>
                <p className="t-body mt-2 max-w-xs">Pieces you add will wait here for you.</p>
              </div>
              <Link href="/shop" onClick={close} className={btn("primary", "md")}>Explore the collection</Link>
              <ul className="mt-2 flex flex-wrap gap-2">
                {EMPTY_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={close} className="press inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-meta font-medium text-white transition-colors hover:border-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <div className="px-6 pb-2 pt-1"><DeliveryProgress subtotal={subtotal} threshold={freeThreshold} /></div>
              <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-6">
                {state.items.map((item) => (
                  <BagLine
                    key={item.variantId}
                    item={item}
                    dispatch={dispatch}
                    onNavigate={close}
                    fresh={state.lastAdded?.id === item.variantId ? state.lastAdded.n : undefined}
                  />
                ))}
              </ul>
              {suggestion?.quick && (
                <div key={suggestion.handle} className="animate-swap border-t border-line px-6 py-4">
                  <p className="mb-3 text-meta text-ash">Goes well with your bag</p>
                  <div className="flex items-center gap-4">
                    <Link href={`/products/${suggestion.handle}`} onClick={close} aria-label={suggestion.title} className="relative h-16 w-16 shrink-0 overflow-hidden bg-obsidian">
                      <SmartImage src={suggestion.image?.url} alt="" fill sizes="64px" className="object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-meta font-medium text-white">{suggestion.title}</p>
                      <p className="tabular text-meta text-silver">{suggestion.priceLabel}</p>
                    </div>
                    <button type="button" onClick={() => suggestion.quick && dispatch({ type: "ADD", item: suggestion.quick })} className={btn("outline", "sm", "min-h-11")}>Add</button>
                  </div>
                </div>
              )}
              <div className="safe-bottom border-t border-line px-6 pb-6 pt-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-ui text-silver">Subtotal</span>
                  <span className="tabular text-[1.25rem] font-medium tracking-[-0.02em] text-white">
                    <Tick n={subtotal}>{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</Tick>
                  </span>
                </div>
                <p className="mt-1 text-meta text-ash">Delivery is calculated at checkout.{international && <> <Link href="/cart" onClick={close} className="underline underline-offset-2">Delivering outside the UK?</Link></>}</p>
                <CheckoutAction live={checkoutLive} items={state.items} checkout={checkout} busy={busy} error={error} className="mt-4" />
                <div className="mt-4 flex items-center justify-between text-meta text-ash">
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
