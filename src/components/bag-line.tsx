"use client";

import { Nb } from "./ui/nb";
import Link from "next/link";
import { useEffect, useRef, useState, type Dispatch } from "react";
import { type BagAction, type BagItem } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import { SmartImage } from "./ui/smart-image";
import { Tick } from "./ui/tick";
import { IconMinus, IconPlus } from "./ui/icons";

const MAX_QTY = 10;

/**
 * One line in the bag. It arrives by unfolding, leaves by folding away (the row stays mounted for 240ms so the
 * list below glides up instead of snapping), and a piece that was just added gets a brief warm highlight.
 * Quantity and price changes settle in place; nothing here waits on an animation before it acts on state.
 */
export function BagLine({
  item,
  dispatch,
  onNavigate,
  size = "md",
  fresh,
}: {
  item: BagItem;
  dispatch: Dispatch<BagAction>;
  onNavigate?: () => void;
  size?: "md" | "lg";
  /** Changes every time this piece is added: replays the highlight. Omit outside the bag sheet. */
  fresh?: number;
}) {
  const thumb = size === "lg" ? "h-28 w-28 sm:h-32 sm:w-32" : "h-24 w-24";
  const step = "press flex h-11 w-11 items-center justify-center text-silver transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-30";
  const [gone, setGone] = useState(false);
  const row = useRef<HTMLLIElement>(null);

  const remove = () => {
    if (gone) return;
    setGone(true);
    setTimeout(() => dispatch({ type: "REMOVE", variantId: item.variantId }), 240);
  };
  const setQty = (q: number) => (q < 1 ? remove() : dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: Math.min(MAX_QTY, q) }));

  useEffect(() => {
    if (fresh) row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [fresh]);

  const lineTotal = Number(item.price.amount) * item.quantity;
  const href = item.bundle ? "/gifts/build" : `/products/${item.productHandle}`;
  return (
    <li ref={row} className="relative">
      {fresh ? <span key={fresh} aria-hidden className="pointer-events-none absolute inset-y-0 -inset-x-6 [animation:flash_1100ms_var(--ease-out)_both]" /> : null}
      <div className="fold" data-gone={gone} aria-hidden={gone || undefined} inert={gone || undefined}>
        <div className="flex gap-4 py-5">
          <Link href={href} onClick={onNavigate} className={`relative ${thumb} shrink-0 overflow-hidden bg-obsidian`}>
            <SmartImage src={item.image?.url} alt={item.image?.alt ?? item.productTitle} fill sizes="128px" className="object-cover" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={href} onClick={onNavigate} className="-my-2 line-clamp-2 py-2 text-ui font-medium tracking-[-0.011em] text-white">
                  <Nb text={item.productTitle} />
                </Link>
                {item.variantTitle && !item.bundle && <p className="mt-0.5 text-meta text-silver">{item.variantTitle}</p>}
                {item.bundle && (
                  <ul className="mt-1 space-y-0.5 text-meta text-silver">
                    {item.bundle.items.map((c) => <li key={c.variantId}>{c.quantity} x {c.title}{c.variantTitle && c.variantTitle !== "Default" ? `, ${c.variantTitle}` : ""}</li>)}
                    {item.bundle.message && <li className="text-ash">With a personal message</li>}
                  </ul>
                )}
              </div>
              <span className="tabular shrink-0 text-ui text-white">
                <Tick n={lineTotal}>{formatMoney({ amount: lineTotal.toFixed(2), currencyCode: item.price.currencyCode })}</Tick>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="-ml-3 flex items-center">
                <button onClick={() => setQty(item.quantity - 1)} aria-label={item.quantity === 1 ? `Remove ${item.productTitle}` : "Decrease quantity"} className={step}>
                  <IconMinus size={15} />
                </button>
                <span className="tabular w-6 text-center text-meta font-medium text-white" aria-live="polite" aria-atomic="true">
                  <Tick n={item.quantity}>{item.quantity}</Tick>
                </span>
                <button onClick={() => setQty(item.quantity + 1)} disabled={item.quantity >= MAX_QTY} aria-label="Increase quantity" className={step}>
                  <IconPlus size={15} />
                </button>
              </div>
              <button
                onClick={remove}
                aria-label={`Remove ${item.productTitle}`}
                className="press -mr-2 inline-flex min-h-11 items-center px-2 text-meta text-silver underline-offset-4 transition-colors hover:text-white hover:underline"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
