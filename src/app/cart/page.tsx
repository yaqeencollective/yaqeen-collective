import type { Metadata } from "next";
import { ClientCart } from "./client-cart";
import { getConfig } from "@/lib/content";
import { resolveSignup } from "@/lib/signup";
import { issuanceReady } from "@/lib/welcome-code";
import { NewsletterForm } from "@/components/newsletter-form";
import { getShippingConfig, getOfferedCountries } from "@/lib/shipping-settings";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function CartPage() {
  const [ship, countries, { newsletter }] = await Promise.all([getShippingConfig(), getOfferedCountries(), getConfig()]);
  const view = resolveSignup(newsletter, issuanceReady());
  return (
    <div className="wrap top-pad pb-8">
      <h1 className="t-display">Your bag</h1>
      <ClientCart freeThreshold={ship.freeThresholdGBP} countries={countries} />
      {newsletter.enabled && (
        <details className="mt-12 max-w-xl border-t border-line pt-6">
          <summary className="cursor-pointer text-meta text-silver">Hear first about new collections and restocks (optional)</summary>
          <div className="mt-4"><NewsletterForm config={view} source="cart" tone="compact" /></div>
        </details>
      )}
    </div>
  );
}
