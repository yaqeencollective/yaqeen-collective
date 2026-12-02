"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useBag, type BagItem, type BagAction } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import site from "../../data/site.json";

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function EmptyBagIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-300">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 01-8 0" />
    </svg>
  );
}

export function BagDrawer() {
  const { state, dispatch } = useBag();
  const [checkingOut, setCheckingOut] = useState(false);

  const subtotal = state.items.reduce(
    (sum, item) => sum + parseFloat(item.price.amount) * item.quantity,
    0,
  );
  const currency = state.items[0]?.price.currencyCode ?? "GBP";
  const freeThreshold = site.shipping.freeThresholdGBP;
  const remaining = Math.max(0, freeThreshold - subtotal);
  const progressPct = Math.min(100, (subtotal / freeThreshold) * 100);
  const totalQty = state.items.reduce((n, i) => n + i.quantity, 0);

  async function handleCheckout() {
    if (!state.items.length) return;
    setCheckingOut(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: state.items }),
      });
      const data: { url?: string; error?: string } = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error ?? "Checkout is not yet available. Please contact support@yaqeencollective.com");
      }
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => dispatch({ type: "CLOSE" })}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          state.isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      />

      {/* Drawer panel */}
      <aside
        aria-label="Your bag"
        role="dialog"
        aria-modal="true"
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out ${
          state.isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-zinc-900">Your bag</h2>
            {totalQty > 0 && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                {totalQty}
              </span>
            )}
          </div>
          <button
            onClick={() => dispatch({ type: "CLOSE" })}
            aria-label="Close bag"
            className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <XIcon />
          </button>
        </div>

        {/* Empty state */}
        {state.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16">
            <div className="rounded-full bg-zinc-50 p-6">
              <EmptyBagIcon />
            </div>
            <p className="text-sm font-semibold text-zinc-900">Your bag is empty</p>
            <p className="text-xs text-zinc-400">Add something beautiful to get started</p>
            <button
              onClick={() => dispatch({ type: "CLOSE" })}
              className="mt-2 rounded-full bg-black px-8 py-3 text-sm font-medium text-white transition-opacity hover:opacity-80"
            >
              Continue shopping
            </button>
          </div>
        ) : (
          <>
            {/* Free delivery progress */}
            <div className="border-b border-zinc-100 px-6 py-4">
              {remaining > 0 ? (
                <p className="mb-2.5 text-xs text-zinc-500">
                  Add{" "}
                  <span className="font-semibold text-zinc-900">
                    {formatMoney({ amount: remaining.toFixed(2), currencyCode: currency })}
                  </span>{" "}
                  more for free UK delivery
                </p>
              ) : (
                <p className="mb-2.5 text-xs font-medium text-emerald">✓ Free UK delivery unlocked</p>
              )}
              <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-gold transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Items */}
            <ul className="flex-1 overflow-y-auto divide-y divide-zinc-50 px-6">
              {state.items.map((item) => (
                <BagLineItem key={item.variantId} item={item} dispatch={dispatch} />
              ))}
            </ul>

            {/* Footer */}
            <div className="space-y-4 border-t border-zinc-100 px-6 py-6">
              <div className="flex items-center justify-between">
                <span className="text-sm text-zinc-500">Subtotal</span>
                <span className="text-base font-bold text-zinc-900">
                  {formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}
                </span>
              </div>
              <p className="text-xs text-zinc-400">Taxes and shipping calculated at checkout.</p>
              <button
                onClick={handleCheckout}
                disabled={checkingOut}
                className="w-full rounded-2xl bg-black py-4 text-sm font-semibold text-white transition-opacity hover:opacity-80 disabled:opacity-50"
              >
                {checkingOut ? "Redirecting…" : "Checkout"}
              </button>
              <div className="text-center">
                <Link
                  href="/cart"
                  onClick={() => dispatch({ type: "CLOSE" })}
                  className="text-xs text-zinc-400 underline underline-offset-2 hover:text-zinc-700 transition-colors"
                >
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

function BagLineItem({ item, dispatch }: { item: BagItem; dispatch: React.Dispatch<BagAction> }) {
  return (
    <li className="flex gap-4 py-5">
      <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-zinc-100">
        {item.image && (
          <Image
            src={item.image.url}
            alt={item.image.alt}
            fill
            sizes="64px"
            className="object-cover"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between gap-2">
        <div className="flex justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/products/${item.productHandle}`}
              className="block truncate text-sm font-medium text-zinc-900 hover:text-gold transition-colors"
            >
              {item.productTitle}
            </Link>
            {item.variantTitle && (
              <p className="mt-0.5 text-xs text-zinc-400">{item.variantTitle}</p>
            )}
          </div>
          <button
            onClick={() => dispatch({ type: "REMOVE", variantId: item.variantId })}
            aria-label={`Remove ${item.productTitle}`}
            className="shrink-0 text-zinc-300 transition-colors hover:text-zinc-700"
          >
            <XIcon size={14} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-0.5 rounded-xl border border-zinc-200 overflow-hidden">
            <button
              onClick={() =>
                dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity - 1 })
              }
              aria-label="Decrease quantity"
              className="flex h-7 w-8 items-center justify-center text-sm text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-medium text-zinc-900">{item.quantity}</span>
            <button
              onClick={() =>
                dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity + 1 })
              }
              aria-label="Increase quantity"
              className="flex h-7 w-8 items-center justify-center text-sm text-zinc-500 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
            >
              +
            </button>
          </div>
          <span className="text-sm font-semibold text-zinc-900">
            {formatMoney({
              amount: (parseFloat(item.price.amount) * item.quantity).toFixed(2),
              currencyCode: item.price.currencyCode,
            })}
          </span>
        </div>
      </div>
    </li>
  );
}
