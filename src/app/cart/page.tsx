import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatMoney } from "@/lib/format";
import { updateLine } from "./actions";
import { readCart } from "@/lib/cart";
import site from "../../../data/site.json";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-14">
      <h1 className="font-serif text-4xl">Your bag</h1>
      <Suspense fallback={<p className="mt-8 text-stone">Loading your bag…</p>}>
        <CartContents />
      </Suspense>
    </div>
  );
}

async function CartContents() {
  const cart = await readCart();
  if (!cart || cart.lines.length === 0) {
    return (
      <div className="mt-8">
        <p className="text-stone">Your bag is empty.</p>
        <Link href="/shop" className="mt-6 inline-block rounded-full bg-charcoal px-6 py-3 text-sm text-ivory">Continue shopping</Link>
      </div>
    );
  }

  const threshold = site.shipping.freeThresholdGBP;
  const subtotal = Number(cart.subtotal.amount);
  const remaining = Math.max(0, threshold - subtotal);

  return (
    <div className="mt-8">
      <p className="rounded-sm bg-cream px-4 py-3 text-sm">
        {remaining > 0
          ? `You're ${formatMoney({ amount: remaining.toFixed(2), currencyCode: cart.subtotal.currencyCode })} away from free UK delivery.`
          : "You've unlocked free UK delivery."}
      </p>
      <ul className="mt-6 divide-y divide-sand">
        {cart.lines.map((line) => (
          <li key={line.id} className="flex gap-4 py-5">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-sm bg-cream">
              {line.variant.image && <Image src={line.variant.image.url} alt={line.variant.image.alt} fill sizes="80px" className="object-cover" />}
            </div>
            <div className="flex-1">
              <Link href={`/products/${line.productHandle}`} className="font-medium">{line.productTitle}</Link>
              {line.variant.title !== "Default Title" && <p className="text-sm text-stone">{line.variant.title}</p>}
              <form action={updateLine} className="mt-2 flex items-center gap-2 text-sm">
                <input type="hidden" name="lineId" value={line.id} />
                <label className="sr-only" htmlFor={`qty-${line.id}`}>Quantity</label>
                <select id={`qty-${line.id}`} name="quantity" defaultValue={line.quantity} className="rounded-sm border border-sand bg-ivory px-2 py-1">
                  {Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{n === 0 ? "Remove" : n}</option>)}
                </select>
                <button className="underline">Update</button>
              </form>
            </div>
            <p className="text-sm">{formatMoney(line.variant.price)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center justify-between border-t border-sand pt-6">
        <span>Subtotal</span>
        <span className="text-lg">{formatMoney(cart.subtotal)}</span>
      </div>
      <p className="mt-1 text-sm text-stone">Shipping calculated at checkout.</p>
      {cart.checkoutUrl && (
        <a href={cart.checkoutUrl} className="mt-6 block rounded-full bg-emerald px-6 py-4 text-center text-ivory hover:bg-emerald-dark">
          Checkout securely
        </a>
      )}
    </div>
  );
}
