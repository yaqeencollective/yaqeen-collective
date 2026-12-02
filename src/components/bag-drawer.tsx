"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "./bag-line";
import { DeliveryProgress } from "./bag-summary";
import { Placeholder } from "./ui/placeholder";
import { btn } from "./ui/button";
import { IconClose } from "./ui/icons";

export function BagDrawer() {
  const { state, dispatch } = useBag();
  const { checkout, busy, error } = useCheckout(state.items);
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = state.isOpen;

  const subtotal = state.items.reduce((s, i) => s + Number(i.price.amount) * i.quantity, 0);
  const qty = state.items.reduce((n, i) => n + i.quantity, 0);
  const currency = state.items[0]?.price.currencyCode ?? "GBP";
  const close = () => dispatch({ type: "CLOSE" });

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => closeRef.current?.focus(), 300);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dispatch({ type: "CLOSE" });
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, dispatch]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={close}
        className={`fixed inset-0 z-50 bg-black/65 backdrop-blur-sm transition-opacity duration-500 ease-[var(--ease-ios)] ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        aria-hidden={!open}
        inert={!open}
        className={`fixed z-50 flex flex-col overflow-hidden bg-[#0e0e0e] ring-hair shadow-[0_-30px_80px_-20px_rgba(0,0,0,0.9)]
          inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[32px]
          md:inset-y-3 md:left-auto md:right-3 md:max-h-none md:w-[440px] md:rounded-[32px]
          ${open
            ? "visible translate-x-0 translate-y-0 transition-transform duration-[600ms] ease-[var(--ease-ios)]"
            : "invisible translate-y-full transition-[transform,visibility] duration-[600ms] ease-[var(--ease-ios)] [transition-delay:0s,600ms] md:translate-x-[110%] md:translate-y-0"}`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/15 md:hidden" />
        <div className="flex items-center justify-between px-6 pb-2 pt-4 md:pt-6">
          <h2 className="headline text-[1.75rem] text-snow">
            Bag{qty > 0 && <span className="ml-2 align-top text-sm font-medium text-silver">{qty}</span>}
          </h2>
          <button ref={closeRef} onClick={close} aria-label="Close bag" className="glass flex h-10 w-10 items-center justify-center rounded-full text-snow transition-transform active:scale-90">
            <IconClose size={17} />
          </button>
        </div>

        {state.items.length === 0 ? (
          <div className="relative flex flex-1 flex-col items-center justify-center gap-3 px-8 py-16 text-center">
            <div className="relative mb-3 h-36 w-36 overflow-hidden rounded-[2rem]">
              <Placeholder variant="tile" />
            </div>
            <p className="headline text-xl">Your bag is empty</p>
            <p className="max-w-[16rem] text-sm text-silver">Pieces chosen for quality, modesty and purpose are waiting.</p>
            <Link href="/shop" onClick={close} className={btn("primary", "md", "mt-4")}>
              Explore the collection
            </Link>
          </div>
        ) : (
          <>
            <div className="px-6 pt-3">
              <DeliveryProgress subtotal={subtotal} />
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-6">
              {state.items.map((item) => (
                <BagLine key={item.variantId} item={item} dispatch={dispatch} onNavigate={close} />
              ))}
            </ul>
            <div className="safe-bottom border-t border-line bg-[#0e0e0e] px-6 pb-6 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-silver">Subtotal</span>
                <span className="tabular text-xl font-semibold tracking-tight text-snow">
                  {formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}
                </span>
              </div>
              <p className="mt-1 text-xs text-ash">Delivery and taxes are calculated at checkout.</p>
              {error && (
                <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}
              <button onClick={checkout} disabled={busy} className={btn("primary", "lg", "mt-4 w-full")}>
                {busy ? "Preparing secure checkout…" : "Checkout"}
              </button>
              <div className="mt-3 flex items-center justify-between text-xs text-ash">
                <span>Secure payment via Stripe</span>
                <Link href="/cart" onClick={close} className="text-silver underline-offset-4 hover:text-snow hover:underline">
                  View full bag
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
