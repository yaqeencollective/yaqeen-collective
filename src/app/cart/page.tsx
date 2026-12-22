import type { Metadata } from "next";
import { ClientCart } from "./client-cart";
import { getShippingConfig, getOfferedCountries } from "@/lib/shipping-settings";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function CartPage() {
  const [ship, countries] = await Promise.all([getShippingConfig(), getOfferedCountries()]);
  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display">Your bag</h1>
      <ClientCart freeThreshold={ship.freeThresholdGBP} countries={countries} />
    </div>
  );
}
