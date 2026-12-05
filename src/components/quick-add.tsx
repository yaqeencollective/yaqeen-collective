"use client";

import { useState } from "react";
import Link from "next/link";
import { useBag, type BagItem } from "@/context/bag-context";
import { IconArrow, IconCheck, IconPlus } from "./ui/icons";

/** One-tap add for single-variant products; a link to choose options otherwise. */
export function QuickAdd({
  item,
  href,
  soldOut,
  label,
}: {
  item: Omit<BagItem, "quantity"> | null;
  href: string;
  soldOut?: boolean;
  label: string;
}) {
  const { dispatch } = useBag();
  const [done, setDone] = useState(false);
  const cls =
    "relative flex h-9 w-9 shrink-0 items-center after:absolute after:-inset-[5px] after:content-[''] items-center justify-center rounded-full border border-white/25 text-white transition-[transform,background-color,border-color,color] duration-[var(--dur-hover)] ease-[var(--ease-out)] [@media(hover:hover)]:hover:border-white [@media(hover:hover)]:hover:bg-white [@media(hover:hover)]:hover:text-black active:scale-90";

  if (soldOut) return null;
  if (!item) {
    return (
      <Link href={href} aria-label={`Choose options for ${label}`} className={cls}>
        <IconArrow size={15} />
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Add ${label} to bag`}
      onClick={() => {
        dispatch({ type: "ADD", item });
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
      className={`${cls} ${done ? "!border-gold !bg-transparent !text-gold" : ""}`}
    >
      <span key={done ? "c" : "p"} className="animate-pop flex">{done ? <IconCheck size={16} /> : <IconPlus size={16} />}</span>
    </button>
  );
}
