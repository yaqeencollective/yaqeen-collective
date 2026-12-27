"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBag } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import { UNAVAILABLE_LABEL, variantAvailability } from "@/lib/availability";
import type { Product } from "@/lib/commerce/types";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";
import { track } from "./analytics";
import { SizeGuide } from "./size-guide";
import { useSlider } from "./ui/slider";
import { useSiteFlags } from "@/context/site-flags";
import { ORDER_NOT_OPEN_NOTE } from "@/lib/launch-flags";
import { WaitlistForm } from "./waitlist-form";

const isDefault = (t: string) => t === "Default" || t === "Default Title";

export type Colour = { handle: string; label: string; hex: string; active?: boolean };

export function PurchasePanel({ product, colours = [], sizeGuide, facts = [], notifyConsentText }: { product: Product; colours?: Colour[]; sizeGuide?: { height: string; size: string }[] | null; facts?: { text: string; href: string }[]; notifyConsentText?: string }) {
  const { dispatch } = useBag();
  const { catalogueOnly } = useSiteFlags();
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
  // Only ever shown when the catalogue genuinely tracks stock and it is low — never invented.
  const low = Boolean(variant?.lowStock && variant.availableForSale);

  const lastVariant = useRef(variant?.id);
  useEffect(() => {
    if (!variant || variant.id === lastVariant.current) return;
    lastVariant.current = variant.id;
    if (variant.image) window.dispatchEvent(new CustomEvent("yaqeen:variant-image", { detail: variant.image.url }));
  }, [variant]);

  useEffect(() => { track("product_view", { handle: product.handle }); }, [product.handle]);

  // Sticky buy bar (mobile) appears once the main button has scrolled up out of view (not while it is still below the fold).
  useEffect(() => {
    const el = cta.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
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
    track("add_to_bag", { handle: product.handle, valuePence: Math.round(Number(variant.price.amount) * 100) });
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  }

  // Genuinely sold out reads "Sold out"; an existing product whose stock has not been counted yet reads "Currently unavailable".
  const label = !canBuy ? (variant && variantAvailability(product, variant).state === "sold_out" ? "Sold out" : UNAVAILABLE_LABEL) : added ? "Added" : "Add to bag";
  const selectionText = product.options.map((o) => (selected[o.name] ? `${o.name} ${selected[o.name]}` : "")).filter(Boolean).join(" · ");

  return (
    <div>
      {/* Price */}
      <div className="flex items-baseline gap-3" aria-live="polite">
        <p className="tabular text-[1.25rem] font-medium tracking-[-0.02em] text-white md:text-[1.375rem]">{variant ? formatMoney(variant.price) : ""}</p>
        {variant?.compareAtPrice && <s className="tabular text-base text-ash">{formatMoney(variant.compareAtPrice)}</s>}
      </div>

      {/* Colour — sibling products of the same design */}
      {colours.length > 1 && (
        <div className="mt-7">
          <p className="mb-3 flex justify-between text-meta">
            <span className="font-medium text-white">Colour</span>
            <span className="text-silver">{colours.find((c) => c.active)?.label}</span>
          </p>
          <ul className="flex flex-wrap gap-3">
            {colours.map((c) => (
              <li key={c.handle}>
                <Link
                  href={`/products/${c.handle}`}
                  replace
                  scroll={false}
                  aria-label={c.label}
                  aria-current={c.active ? "true" : undefined}
                  className="press relative block h-11 w-11 rounded-full border border-line-strong p-[3px] transition-colors hover:border-white/70"
                >
                  {/* the selection ring draws in on the newly chosen swatch (a shared-element travel does not run across Next navigations) */}
                  {c.active && <span aria-hidden className="ring-in pointer-events-none absolute -inset-px rounded-full border border-white" />}
                  <span className="block h-full w-full rounded-full border border-white/15" style={{ background: c.hex }} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Options */}
      {product.options.map((option) => (
        <fieldset key={option.name} className="mt-8">
          <legend className="mb-3 flex w-full items-baseline justify-between text-meta">
            <span className="font-medium text-white">{option.name}</span>
            <span className="flex items-baseline gap-4 text-silver">
              {selected[option.name]}
              {option.name === "Size" && sizeGuide && sizeGuide.length > 0 && <SizeGuide rows={sizeGuide} product={product.title} />}
            </span>
          </legend>
          <OptionPills
            values={option.values.map((value) => {
              const wanted = { ...selected, [option.name]: value };
              const match = product.variants.find((v) => Object.entries(wanted).every(([k, val]) => v.selectedOptions[k] === val));
              return { value, soldOut: !match || (!catalogueOnly && !match.availableForSale) };
            })}
            active={selected[option.name]}
            onPick={(value) => setSelected((s) => ({ ...s, [option.name]: value }))}
          />
        </fieldset>
      ))}

      {low && <p className="mt-6 text-meta text-white" role="status">Low stock in this size</p>}

      {/* CTA */}
      {catalogueOnly ? <p className="mt-8 text-meta leading-relaxed text-silver" role="status">{ORDER_NOT_OPEN_NOTE}</p> : <button ref={cta} type="button" onClick={add} disabled={!canBuy} className={btn("primary", "lg", "mt-8 w-full")}>
        <span key={label} className="animate-swap inline-flex items-center gap-2">
          {added && <IconCheck size={18} className="text-black" />}
          {label}
        </span>
      </button>}

      {!canBuy && notifyConsentText && (
        <details className="mt-6 border-t border-line pt-5" open>
          <summary className="cursor-pointer text-meta font-medium text-white">Notify me when available</summary>
          <p className="mt-2 text-meta text-silver">Choose your colour and size. We will email you once about this piece. Free, no obligation, and not added to general marketing unless you tick the separate box.</p>
          <div className="mt-4"><WaitlistForm consentText={notifyConsentText} source="product" cta="Notify me when available" product={{ handle: product.handle, title: product.title, colours: product.options.find((o) => ["Colour", "Color"].includes(o.name))?.values ?? [], sizes: product.options.find((o) => o.name === "Size")?.values ?? [] }} /></div>
        </details>
      )}

      {facts.length > 0 && !catalogueOnly && (
        <ul className="mt-3 text-meta text-silver">
          {facts.map((f) => (
            <li key={f.text}><Link href={f.href} className="inline-block py-1.5 transition-colors hover:text-white">{f.text}</Link></li>
          ))}
        </ul>
      )}

      {/* Phone: pinned buy bar once the main button has scrolled away */}
      <div
        aria-hidden={!barVisible || catalogueOnly}
        hidden={catalogueOnly}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-black/90 backdrop-blur-xl md:hidden transition-transform duration-[var(--dur-panel)] ease-[var(--ease-out)] ${
          barVisible ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
      >
        <div className="safe-bottom flex items-center gap-4 px-[var(--pad)] pt-3 pb-3">
          <div className="min-w-0 flex-1">
            <p className="tabular text-[16px] font-medium leading-tight text-white">{variant ? formatMoney(variant.price) : ""}</p>
            <p className="truncate text-meta text-silver">{selectionText || product.title}</p>
          </div>
          <button type="button" tabIndex={barVisible ? 0 : -1} onClick={add} disabled={!canBuy} className={btn("primary", "md", "px-7")}>
            <span key={label} className="animate-swap inline-flex items-center gap-2">
              {added && <IconCheck size={17} />}
              {label}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Size / option pills with one white indicator that glides to the choice. The state changes on pointer-down time (immediate); the glide is cosmetic. */
function OptionPills({ values, active, onPick }: { values: { value: string; soldOut: boolean }[]; active: string | undefined; onPick: (v: string) => void }) {
  const { root, ind } = useSlider<HTMLDivElement>(active ?? null);
  return (
    <div ref={root} className="relative flex flex-wrap gap-2">
      <span ref={ind} aria-hidden data-ready="false" className="slider pointer-events-none absolute left-0 top-0 rounded-full bg-white" />
      {values.map(({ value, soldOut }) => {
        const on = active === value;
        return (
          <button
            key={value}
            type="button"
            data-slide={value}
            aria-pressed={on}
            onClick={() => onPick(value)}
            className={`press relative min-h-11 min-w-[3.5rem] rounded-full border px-5 py-2.5 text-meta font-medium transition-[color,border-color] duration-[var(--dur-ui)] ease-[var(--ease-out)] ${
              on ? "border-white text-black" : "border-line-strong text-white [@media(hover:hover)]:hover:border-white"
            } ${soldOut && !on ? "!text-ash line-through decoration-ash/60" : ""}`}
          >
            {value}
            {soldOut && <span className="sr-only"> (sold out)</span>}
          </button>
        );
      })}
    </div>
  );
}
