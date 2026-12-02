"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useBag } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import site from "../../../data/site.json";

export function ClientCart() {
  const { state, dispatch } = useBag();
  const [checkingOut, setCheckingOut] = useState(false);

  const subtotal = state.items.reduce(
    (sum, item) => sum + parseFloat(item.price.amount) * item.quantity,
    0,
  );
  const currency = state.items[0]?.price.currencyCode ?? "GBP";
  const remaining = Math.max(0, site.shipping.freeThresholdGBP - subtotal);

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

  if (state.items.length === 0) {
    return (
      <div className="mt-12 text-center">
        <p className="text-zinc-500">Your bag is empty.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-full bg-black px-8 py-3 text-sm font-medium text-white hover:opacity-80 transition-opacity"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10 lg:grid lg:grid-cols-[1fr_380px] lg:gap-16">
      {/* Items */}
      <div>
        {remaining > 0 && (
          <div className="mb-6 rounded-2xl bg-zinc-50 px-5 py-4 text-sm text-zinc-600">
            Add{" "}
            <span className="font-semibold text-zinc-900">
              {formatMoney({ amount: remaining.toFixed(2), currencyCode: currency })}
            </span>{" "}
            more for free UK delivery.
          </div>
        )}
        {remaining <= 0 && (
          <div className="mb-6 rounded-2xl bg-emerald/10 px-5 py-4 text-sm font-medium text-emerald">
            ✓ You&apos;ve unlocked free UK delivery.
          </div>
        )}

        <ul className="divide-y divide-zinc-100">
          {state.items.map((item) => (
            <li key={item.variantId} className="flex gap-5 py-6">
              <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-zinc-100">
                {item.image && (
                  <Image src={item.image.url} alt={item.image.alt} fill sizes="80px" className="object-cover" />
                )}
              </div>
              <div className="flex-1">
                <Link href={`/products/${item.productHandle}`} className="text-sm font-semibold text-zinc-900 hover:text-gold transition-colors">
                  {item.productTitle}
                </Link>
                {item.variantTitle && (
                  <p className="mt-0.5 text-xs text-zinc-400">{item.variantTitle}</p>
                )}
                <div className="mt-3 flex items-center gap-4">
                  <div className="inline-flex items-center gap-0.5 rounded-xl border border-zinc-200">
                    <button
                      onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity - 1 })}
                      className="flex h-7 w-8 items-center justify-center text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
                      aria-label="Decrease"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-sm font-medium">{item.quantity}</span>
                    <button
                      onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity + 1 })}
                      className="flex h-7 w-8 items-center justify-center text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
                      aria-label="Increase"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => dispatch({ type: "REMOVE", variantId: item.variantId })}
                    className="text-xs text-zinc-400 underline hover:text-zinc-700 transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <p className="text-sm font-semibold text-zinc-900">
                {formatMoney({
                  amount: (parseFloat(item.price.amount) * item.quantity).toFixed(2),
                  currencyCode: item.price.currencyCode,
                })}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Order summary */}
      <div className="mt-10 lg:mt-0">
        <div className="rounded-3xl bg-zinc-50 p-8">
          <h2 className="text-base font-semibold">Order summary</h2>
          <div className="mt-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">Subtotal</span>
              <span className="font-medium">{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Shipping</span>
              <span className="font-medium">{remaining <= 0 ? "Free" : "Calculated at checkout"}</span>
            </div>
          </div>
          <div className="mt-6 flex justify-between border-t border-zinc-200 pt-4 text-base font-bold">
            <span>Total</span>
            <span>{formatMoney({ amount: subtotal.toFixed(2), currencyCode: currency })}</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={checkingOut}
            className="mt-6 w-full rounded-2xl bg-black py-4 text-sm font-semibold text-white transition-opacity hover:opacity-80 disabled:opacity-50"
          >
            {checkingOut ? "Redirecting…" : "Checkout"}
          </button>
          <p className="mt-4 text-center text-xs text-zinc-400">
            Secure checkout powered by Stripe
          </p>
        </div>
      </div>
    </div>
  );
}
