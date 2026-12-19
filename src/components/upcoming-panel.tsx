import type { Product } from "@/lib/commerce/types";
import { productAvailability } from "@/lib/availability";
import { formatMoney } from "@/lib/format";
import { WaitlistForm } from "./waitlist-form";

const opt = (p: Product, names: string[]) => p.options.find((o) => names.includes(o.name))?.values ?? [];

/**
 * What a product page shows in place of the purchase panel while the product is not on sale.
 * No cart button, no delivery promise, no price commitment: the state, the provisional price (when set) and the early-access form.
 */
export function UpcomingPanel({ product, consentText, source = "product" }: { product: Product; consentText: string; source?: "winter" | "gifts" | "product" }) {
  const a = productAvailability(product);
  const pp = product.provisionalPrice;
  const price = pp ? (pp.min.amount === pp.max.amount ? formatMoney(pp.min) : `${formatMoney(pp.min)} to ${formatMoney(pp.max)}`) : null;
  return (
    <div>
      <p className="inline-flex min-h-8 items-center rounded-full border border-line-strong px-3.5 text-meta font-medium text-white">{a.label}</p>
      {price && (
        <p className="mt-5 tabular text-[1.25rem] font-medium tracking-[-0.02em] text-white md:text-[1.375rem]">
          {price} <span className="text-meta font-normal text-silver">provisional</span>
        </p>
      )}
      {price && <p className="mt-1.5 text-meta text-silver">Final pricing is confirmed once the piece is sourced.</p>}
      <div className="mt-8">
        <h2 className="t-sub">Early access</h2>
        <p className="mt-2 text-meta text-silver">Tell us your colour and size. We will let you know first when it is ready.</p>
        <div className="mt-6">
          <WaitlistForm consentText={consentText} source={source} product={{ handle: product.handle, title: product.title, colours: opt(product, ["Colour", "Color"]), sizes: opt(product, ["Size"]) }} />
        </div>
      </div>
    </div>
  );
}
