import Link from "next/link";
import type { Product } from "@/lib/commerce/types";
import { toCard, type CardProduct } from "@/lib/card";
import { SmartImage } from "./ui/smart-image";
import { QuickAdd } from "./quick-add";
import { Rail } from "./rail";

export { priceLabel, quickItem } from "@/lib/card";

/** Photograph first, then name, variant and price. No card chrome. Works in server and client trees. */
export function ProductCard({ card, priority = false, as: Heading = "h3" }: { card: CardProduct; priority?: boolean; as?: "h2" | "h3" }) {
  const href = `/products/${card.handle}`;
  return (
    <article className="group">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-obsidian">
        <SmartImage
          src={card.image?.url}
          alt={card.image?.alt ?? card.title}
          fill
          priority={priority}
          quality={85}
          sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"
          className="zoom object-cover"
        />
        {!card.available && <span className="absolute left-3 top-3 bg-black/70 px-2.5 py-1 text-[13px] font-medium text-white backdrop-blur-sm">Sold out</span>}
      </Link>
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Heading className="text-[17px] font-medium leading-snug tracking-[-0.011em] text-white">
            <Link href={href}>{card.title}</Link>
          </Heading>
          {card.subtitle && <p className="mt-0.5 truncate text-[15px] text-silver">{card.subtitle}</p>}
          <p className="tabular mt-1 text-[16px] text-silver">{card.priceLabel}</p>
        </div>
        <QuickAdd item={card.quick} href={href} soldOut={!card.available} label={card.title} />
      </div>
    </article>
  );
}

export function CardGrid({ cards }: { cards: CardProduct[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 md:gap-y-14 xl:grid-cols-4">
      {cards.map((c, i) => (
        <li key={c.id}>
          <ProductCard card={c} priority={i < 4} as="h2" />
        </li>
      ))}
    </ul>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <CardGrid cards={products.map(toCard)} />;
}

/** Horizontal rail with drag, momentum and prev/next controls (Embla). */
export function ProductRail({ products, header }: { products: Product[]; header?: React.ReactNode }) {
  const cards = products.map(toCard);
  return (
    <Rail header={header}>
      {cards.map((c) => (
        <div key={c.id} className="w-[64vw] max-w-[400px] shrink-0 pr-3 sm:w-[40vw] md:pr-5 lg:w-[27vw]">
          <ProductCard card={c} />
        </div>
      ))}
    </Rail>
  );
}
