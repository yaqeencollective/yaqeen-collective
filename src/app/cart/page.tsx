import type { Metadata } from "next";
import { ClientCart } from "./client-cart";
import { getShippingConfig } from "@/lib/shipping-settings";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function CartPage() {
  const ship = await getShippingConfig();
  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display">Your bag</h1>
      <ClientCart freeThreshold={ship.freeThresholdGBP} />
    </div>
  );
}
