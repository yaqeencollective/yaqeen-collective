"use client";

import { useState } from "react";
import { useBag } from "@/context/bag-context";
import type { CardProduct } from "@/lib/card";
import { formatMoney } from "@/lib/format";
import { ProductCard } from "./product-card";
import { btn } from "./ui/button";
import { IconCheck } from "./ui/icons";

/**
 * Complete the look: pieces that pair with this one (rules in lib/look.ts), in stock only.
 * "Add the look" is a single tap when every piece has one option; otherwise each piece links to choose its size.
 */
export function LookSection({ pieces }: { pieces: CardProduct[] }) {
  const { dispatch } = useBag();
  const [done, setDone] = useState(false);
  if (!pieces.length) return null;
  const oneTap = pieces.every((p) => p.quick);
  const total = pieces.reduce((s, p) => s + p.price, 0);

  function addAll() {
    pieces.forEach((p) => p.quick && dispatch({ type: "ADD", item: p.quick }));
    setDone(true);
    setTimeout(() => setDone(false), 2200);
  }

  return (
    <section className="wrap pt-20 md:pt-28" aria-labelledby="look-h">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-14">
        <div className="mb-8 lg:mb-0">
          <h2 id="look-h" className="t-title">Complete the look</h2>
          {oneTap ? (
            <button type="button" onClick={addAll} className={btn("outline", "md", "mt-6")}>
              {done && <IconCheck size={16} className="text-gold" />}
              {done ? "Added" : `Add both · ${formatMoney({ amount: total.toFixed(2), currencyCode: "GBP" })}`}
            </button>
          ) : null}
        </div>
        <ul className="grid max-w-3xl grid-cols-2 gap-x-3 gap-y-10 md:gap-x-5">
          {pieces.map((p) => (
            <li key={p.id}><ProductCard card={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
