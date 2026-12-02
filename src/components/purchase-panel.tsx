"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useBag } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/commerce/types";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

const isDefault = (t: string) => t === "Default" || t === "Default Title";

export function PurchasePanel({ product }: { product: Product }) {
  const { dispatch } = useBag();
  const first = product.variants.find((v) => v.availableForSale) ?? product.variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(first.selectedOptions);
  const [added, setAdded] = useState(false);
  const [barVisible, setBarVisible] = useState(false);
  const cta = useRef<HTMLButtonElement>(null);

  const variant = useMemo(
    () => product.variants.find((v) => Object.entries(selected).every(([k, val]) => v.selectedOptions[k] === val)),
    [product.variants, selected],
  );
  const canBuy = Boolean(variant?.availableForSale);

  // Sticky buy bar (mobile) appears once the main button scrolls out of view.
  useEffect(() => {
    const el = cta.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function add() {
    if (!variant || !canBuy) return;
    dispatch({
      type: "ADD",
      item: {
        variantId: variant.id,
        productHandle: product.handle,
        productTitle: product.title,
        variantTitle: isDefault(variant.title) ? undefined : variant.title,
        price: variant.price,
        image: variant.image ?? product.images[0],
      },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  }

  const label = !canBuy ? "Sold out" : added ? "Added" : "Add to bag";
  const selectionText = product.options.map((o) => (selected[o.name] ? `${o.name} ${selected[o.name]}` : "")).filter(Boolean).join(" · ");

  return (
    <div>
      {/* Price */}
      <div className="flex items-baseline gap-3" aria-live="polite">
        <p className="display tabular text-[2.25rem] text-snow">{variant ? formatMoney(variant.price) : "—"}</p>
        {variant?.compareAtPrice && <s className="tabular text-lg text-ash">{formatMoney(variant.compareAtPrice)}</s>}
      </div>

      {/* Options */}
      {product.options.map((option) => (
        <fieldset key={option.name} className="mt-8">
          <legend className="mb-3 flex w-full items-baseline justify-between text-[13px]">
            <span className="font-semibold text-snow">{option.name}</span>
            <span className="text-silver">{selected[option.name]}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const wanted = { ...selected, [option.name]: value };
              const match = product.variants.find((v) => Object.entries(wanted).every(([k, val]) => v.selectedOptions[k] === val));
              const soldOut = !match || !match.availableForSale;
              const active = selected[option.name] === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected((s) => ({ ...s, [option.name]: value }))}
                  className={`relative min-w-[3.5rem] rounded-full px-5 py-3 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-300 ease-[var(--ease-ios)] active:scale-95 ${
                    active
                      ? "bg-snow text-black"
                      : "bg-charcoal text-snow ring-hair hover:bg-raised"
                  } ${soldOut ? "text-ash line-through decoration-ash/60" : ""}`}
                >
                  {value}
                  {soldOut && <span className="sr-only"> (sold out)</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* CTA */}
      <button
        ref={cta}
        type="button"
        onClick={add}
        disabled={!canBuy}
        className={btn(added ? "gold" : "primary", "lg", "mt-9 w-full")}
      >
        {added && <IconCheck size={18} />}
        {label}
      </button>

      {/* Mobile sticky buy bar */}
      <div
        aria-hidden={!barVisible}
        className={`fixed inset-x-3 z-30 lg:hidden transition-[transform,opacity] duration-500 ease-[var(--ease-ios)] ${
          barVisible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
        }`}
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="glass flex items-center gap-3 rounded-[28px] p-2 pl-5 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)]">
          <div className="min-w-0 flex-1">
            <p className="tabular text-[17px] font-semibold leading-tight text-snow">{variant ? formatMoney(variant.price) : "—"}</p>
            <p className="truncate text-xs text-silver">{selectionText || product.title}</p>
          </div>
          <button type="button" tabIndex={barVisible ? 0 : -1} onClick={add} disabled={!canBuy} className={btn(added ? "gold" : "primary", "md", "h-12 px-7")}>
            {added && <IconCheck size={17} />}
            {label}
          </button>
        </div>
      </div>
    </div>
  );
}
