"use client";

import Link from "next/link";
import type { Dispatch } from "react";
import { type BagAction, type BagItem } from "@/context/bag-context";
import { formatMoney } from "@/lib/format";
import { SmartImage } from "./ui/smart-image";
import { IconClose, IconMinus, IconPlus } from "./ui/icons";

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
  const thumb = size === "lg" ? "h-28 w-24 sm:h-32 sm:w-28" : "h-[88px] w-[72px]";
  const step = "flex h-8 w-8 items-center justify-center rounded-full text-silver transition-colors hover:bg-white/10 hover:text-snow active:scale-90";
  return (
    <li className="flex gap-4 py-5">
      <Link
        href={`/products/${item.productHandle}`}
        onClick={onNavigate}
        className={`relative ${thumb} shrink-0 overflow-hidden rounded-2xl bg-charcoal ring-hair`}
      >
        <SmartImage src={item.image?.url} alt={item.image?.alt ?? item.productTitle} fill sizes="112px" className="object-cover" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/products/${item.productHandle}`}
              onClick={onNavigate}
              className="block truncate text-[15px] font-semibold tracking-tight text-snow"
            >
              {item.productTitle}
            </Link>
            {item.variantTitle && <p className="mt-0.5 text-[13px] text-silver">{item.variantTitle}</p>}
          </div>
          <button
            onClick={() => dispatch({ type: "REMOVE", variantId: item.variantId })}
            aria-label={`Remove ${item.productTitle}`}
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ash transition-colors hover:bg-white/10 hover:text-snow"
          >
            <IconClose size={15} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center rounded-full bg-raised p-0.5">
            <button
              onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: item.quantity - 1 })}
              aria-label="Decrease quantity"
              className={step}
            >
              <IconMinus size={14} />
            </button>
            <span className="tabular w-7 text-center text-sm font-semibold text-snow" aria-live="polite">
              {item.quantity}
            </span>
            <button
              onClick={() => dispatch({ type: "UPDATE_QTY", variantId: item.variantId, quantity: Math.min(10, item.quantity + 1) })}
              aria-label="Increase quantity"
              className={step}
            >
              <IconPlus size={14} />
            </button>
          </div>
          <span className="tabular text-[15px] font-semibold text-snow">
            {formatMoney({ amount: (Number(item.price.amount) * item.quantity).toFixed(2), currencyCode: item.price.currencyCode })}
          </span>
        </div>
      </div>
    </li>
  );
}
