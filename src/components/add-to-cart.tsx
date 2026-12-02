"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { addToCart, type AddToCartState } from "@/app/cart/actions";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/commerce/types";

export function AddToCart({ product }: { product: Product }) {
  const firstAvailable = product.variants.find((v) => v.availableForSale) ?? product.variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(firstAvailable.selectedOptions);
  const [state, action, pending] = useActionState<AddToCartState, FormData>(addToCart, { status: "idle" });

  const variant = useMemo(
    () => product.variants.find((v) => Object.entries(selected).every(([k, val]) => v.selectedOptions[k] === val)),
    [product.variants, selected],
  );

  return (
    <form action={action} className="mt-10 space-y-7">
      {/* Size / option selectors — clean pill buttons */}
      {product.options.map((option) => (
        <fieldset key={option.name}>
          <legend className="mb-3 text-xs font-light uppercase tracking-widest text-stone">
            {option.name}
            {selected[option.name] && (
              <span className="ml-2 text-charcoal normal-case tracking-normal">
                — {selected[option.name]}
              </span>
            )}
          </legend>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const wanted: Record<string, string> = { ...selected, [option.name]: value };
              const match = product.variants.find((v) =>
                Object.entries(wanted).every(([k, val]) => v.selectedOptions[k] === val),
              );
              const soldOut = match ? !match.availableForSale : true;
              const active = selected[option.name] === value;
              return (
                <label
                  key={value}
                  className={`cursor-pointer rounded-full border px-5 py-2 text-sm font-light transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
                    active
                      ? "border-gold bg-gold/8 text-charcoal"
                      : "border-sand text-charcoal hover:border-gold/60"
                  } ${soldOut ? "text-stone/50 line-through" : ""}`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`option-${option.name}`}
                    value={value}
                    checked={active}
                    onChange={() => setSelected((s) => ({ ...s, [option.name]: value }))}
                  />
                  {value}
                  {soldOut && <span className="sr-only"> (sold out)</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <input type="hidden" name="variantId" value={variant?.id ?? ""} />

      {/* Price — gold */}
      {variant && (
        <p className="text-2xl font-medium text-gold" aria-live="polite">
          {formatMoney(variant.price)}
          {variant.compareAtPrice && (
            <s className="ml-3 text-lg font-light text-stone">{formatMoney(variant.compareAtPrice)}</s>
          )}
        </p>
      )}

      {/* Add to bag — full-width black button */}
      <button
        type="submit"
        disabled={!variant?.availableForSale || pending}
        className="w-full bg-ink py-4 text-sm font-medium uppercase tracking-widest text-ivory transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:bg-sand disabled:text-stone"
      >
        {!variant?.availableForSale ? "Sold out" : pending ? "Adding…" : "Add to bag"}
      </button>

      <p className="text-xs font-light text-stone">
        Free UK delivery over £{40} · Dispatched within 1–3 business days · 14-day returns
      </p>

      <p role="status" className="min-h-5 text-sm">
        {state.message}
        {state.status === "added" && (
          <>
            {" "}
            <Link href="/cart" className="underline underline-offset-4 hover:text-gold">
              View bag
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
