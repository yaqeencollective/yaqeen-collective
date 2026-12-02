import type { Metadata } from "next";
import Link from "next/link";
import { ClientCart } from "./client-cart";

export const metadata: Metadata = {
  title: "Your bag",
  robots: { index: false },
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 pb-28 pt-14 lg:px-10">
      <div className="mb-2">
        <Link href="/shop" className="text-xs text-zinc-400 hover:text-gold transition-colors">
          ← Continue shopping
        </Link>
      </div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Your bag</h1>
      <ClientCart />
    </div>
  );
}
