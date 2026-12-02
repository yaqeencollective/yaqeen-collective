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
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-[transform,background-color,color] duration-300 ease-[var(--ease-ios)] active:scale-90";

  if (soldOut) return null;
  if (!item) {
    return (
      <Link href={href} aria-label={`Choose options for ${label}`} className={`${cls} bg-raised text-snow hover:bg-lift`}>
        <IconArrow size={16} />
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
      className={`${cls} ${done ? "bg-gold text-black" : "bg-snow text-black hover:bg-white"}`}
    >
      {done ? <IconCheck size={17} /> : <IconPlus size={18} />}
    </button>
  );
}
