"use client";

import { useMemo, useState } from "react";
import { useBag } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/commerce/types";

export function AddToCart({ product }: { product: Product }) {
  const { dispatch } = useBag();
  const firstAvailable = product.variants.find((v) => v.availableForSale) ?? product.variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(firstAvailable.selectedOptions);
  const [added, setAdded] = useState(false);

  const variant = useMemo(
    () =>
      product.variants.find((v) =>
        Object.entries(selected).every(([k, val]) => v.selectedOptions[k] === val),
      ),
    [product.variants, selected],
  );

  function handleAdd() {
    if (!variant?.availableForSale) return;
    dispatch({
      type: "ADD",
      item: {
        variantId: variant.id,
        productHandle: product.handle,
        productTitle: product.title,
        variantTitle: variant.title !== "Default Title" ? variant.title : undefined,
        price: variant.price,
        image: variant.image ?? product.images[0],
      },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="mt-10 space-y-7">
      {/* Variant options */}
      {product.options.map((option) => (
        <div key={option.name}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">
            {option.name}
            {selected[option.name] && (
              <span className="ml-2 font-normal normal-case tracking-normal text-zinc-900">
                — {selected[option.name]}
              </span>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const wanted: Record<string, string> = { ...selected, [option.name]: value };
              const match = product.variants.find((v) =>
                Object.entries(wanted).every(([k, val]) => v.selectedOptions[k] === val),
              );
              const soldOut = match ? !match.availableForSale : true;
              const active = selected[option.name] === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSelected((s) => ({ ...s, [option.name]: value }))}
                  disabled={soldOut}
                  className={`rounded-full border px-5 py-2 text-sm transition-all duration-150 ${
                    active
                      ? "border-black bg-black text-white"
                      : "border-zinc-200 text-zinc-700 hover:border-zinc-500"
                  } ${soldOut ? "opacity-40 cursor-not-allowed line-through" : ""}`}
                >
                  {value}
                  {soldOut && <span className="sr-only"> (sold out)</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Price */}
      {variant && (
        <p className="text-2xl font-bold text-zinc-900" aria-live="polite">
          {formatMoney(variant.price)}
          {variant.compareAtPrice && (
            <s className="ml-3 text-lg font-normal text-zinc-400">
              {formatMoney(variant.compareAtPrice)}
            </s>
          )}
        </p>
      )}

      {/* Add to bag */}
      <button
        type="button"
        onClick={handleAdd}
        disabled={!variant?.availableForSale}
        className={`w-full rounded-2xl py-4 text-sm font-semibold transition-all duration-200 ${
          added
            ? "bg-zinc-700 text-white"
            : "bg-black text-white hover:opacity-80"
        } disabled:cursor-not-allowed disabled:opacity-30`}
      >
        {!variant?.availableForSale ? "Sold out" : added ? "Added to bag ✓" : "Add to bag"}
      </button>

      <p className="text-xs text-zinc-400">
        Free UK delivery on orders over £40 · 14-day returns
      </p>
    </div>
  );
}
