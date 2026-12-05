"use client";

import { Nb } from "./ui/nb";
import Link from "next/link";
import type { Dispatch } from "react";
import { type BagAction, type BagItem } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import { SmartImage } from "./ui/smart-image";
import { IconMinus, IconPlus } from "./ui/icons";

export function BagLine({
  item,
  dispatch,
  onNavigate,
  size = "md",
}: {
  item: BagItem;
  dispatch: Dispatch<BagAction>;
  onNavigate?: () => void;
  size?: "md" | "lg";
}) {
  const thumb = size === "lg" ? "h-28 w-28 sm:h-32 sm:w-32" : "h-24 w-24";
  const step = "flex h-11 w-11 items-center justify-center text-silver transition-colors hover:text-white active:opacity-60";
  return (
    <li className="flex gap-4 py-5">
      <Link href={`/products/${item.productHandle}`} onClick={onNavigate} className={`relative ${thumb} shrink-0 overflow-hidden bg-obsidian`}>
        <SmartImage src={item.image?.url} alt={item.image?.alt ?? item.productTitle} fill sizes="128px" className="object-cover" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/products/${item.productHandle}`} onClick={onNavigate} className="-my-2 line-clamp-2 py-2 text-ui font-medium tracking-[-0.011em] text-white">
              <Nb text={item.productTitle} />
            </Link>
            {item.variantTitle && <p className="mt-0.5 text-meta text-silver">{item.variantTitle}</p>}
          </div>
          <span className="tabular shrink-0 text-ui text-white">
            {formatMoney({ amount: (Number(item.price.amount) * item.quantity).toFixed(2), currencyCode: item.price.currencyCode })}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="-ml-3 flex items-center">
            <button onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity - 1 })} aria-label="Decrease quantity" className={step}>
              <IconMinus size={15} />
            </button>
            <span className="tabular w-6 text-center text-meta font-medium text-white" aria-live="polite">
              {item.quantity}
            </span>
            <button onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: Math.min(10, item.quantity + 1) })} aria-label="Increase quantity" className={step}>
              <IconPlus size={15} />
            </button>
          </div>
          <button
            onClick={() => dispatch({ type: "REMOVE", variantId: item.variantId })}
            aria-label={`Remove ${item.productTitle}`}
            className="-mr-2 inline-flex min-h-11 items-center px-2 text-meta text-silver underline-offset-4 transition-colors hover:text-white hover:underline"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
