"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { useCheckout } from "@/lib/use-checkout";
import { formatMoney } from "@/lib/format";
import { BagLine } from "./bag-line";
import { DeliveryProgress } from "./bag-summary";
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
        className={`fixed inset-0 z-50 bg-black/70 transition-opacity duration-500 ease-[var(--ease-ios)] ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your bag"
        aria-hidden={!open}
        inert={!open}
        className={`fixed z-50 flex flex-col overflow-hidden bg-[#0a0a0a]
          inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[20px] border-t border-line
          md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-none md:border-l md:border-t-0
          ${open
            ? "visible translate-x-0 translate-y-0 transition-transform duration-[600ms] ease-[var(--ease-ios)]"
            : "invisible translate-y-full transition-[transform,visibility] duration-[600ms] ease-[var(--ease-ios)] [transition-delay:0s,600ms] md:translate-x-full md:translate-y-0"}`}
      >
        <div className="flex items-center justify-between px-6 pb-3 pt-5 md:pt-6">
          <h2 className="t-sub text-white">
            Bag{qty > 0 && <span className="tabular ml-2 text-[15px] font-normal text-silver">({qty})</span>}
          </h2>
          <button ref={closeRef} onClick={close} aria-label="Close bag" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10">
            <IconClose size={20} />
          </button>
        </div>

        {state.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-4 px-6 py-16">
            <p className="t-title">Your bag is empty.</p>
            <p className="t-body max-w-[18rem]">Pieces chosen for quality, modesty and purpose are waiting.</p>
            <Link href="/shop" onClick={close} className={btn("primary", "md", "mt-2")}>
              Explore the collection
            </Link>
          </div>
        ) : (
          <>
            <div className="px-6 pb-2 pt-2">
              <DeliveryProgress subtotal={subtotal} />
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-6">
              {state.items.map((item) => (
                <BagLine key={item.variantId} item={item} dispatch={dispatch} onNavigate={close} />
              ))}
            </ul>
            <div className="safe-bottom border-t border-line px-6 pb-6 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] text-silver">Subtotal</span>
                <span className="tabular text-[1.25rem] font-medium tracking-[-0.02em] text-white">
                  {formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-ash">Delivery and taxes are calculated at checkout.</p>
              {error && (
                <p role="alert" className="mt-3 text-[13px] text-red-300">
                  {error}
                </p>
              )}
              <button onClick={checkout} disabled={busy} className={btn("primary", "lg", "mt-4 w-full")}>
                {busy ? "Preparing secure checkout…" : "Checkout"}
              </button>
              <div className="mt-4 flex items-center justify-between text-[12.5px] text-ash">
                <span>Secure payment via Stripe</span>
                <Link href="/cart" onClick={close} className="text-silver underline-offset-4 hover:text-white hover:underline">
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
