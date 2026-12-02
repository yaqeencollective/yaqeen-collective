import type { Metadata } from "next";
import { ClientCart } from "./client-cart";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-8 pt-28 lg:px-10 lg:pt-36">
      <p className="kicker">Bag</p>
      <h1 className="display mt-4 text-[clamp(2.75rem,7vw,5.5rem)]">Your bag.</h1>
      <ClientCart />
    </div>
  );
}
