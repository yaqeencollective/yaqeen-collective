import type { Metadata } from "next";
import { ClientCart } from "./client-cart";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display">Your bag</h1>
      <ClientCart />
    </div>
  );
}
