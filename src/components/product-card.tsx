import { ViewTransition } from "react";
import Link from "next/link";
import type { Product } from "@/lib/commerce/types";
import { toCard, type CardProduct } from "@/lib/card";
import { SmartImage } from "./ui/smart-image";
import { QuickAdd } from "./quick-add";
import { Rail } from "./rail";
import { frameStyle } from "@/lib/media-roles";
import { Nb } from "./ui/nb";
import { Pan } from "./ui/pan";

export { priceLabel, quickItem } from "@/lib/card";

/** Photograph first, then name, price and only the choices a buyer needs. No card chrome. Works in server and client trees. */
export function ProductCard({ card, priority = false, as: Heading = "h3", featured = false }: { card: CardProduct; priority?: boolean; as?: "h2" | "h3"; featured?: boolean }) {
  const href = `/products/${card.handle}`;
  const f = frameStyle(card.image);
  const contain = f.fit === "contain";
  return (
    <article data-flip={card.handle} className={`group ${featured ? "md:grid md:grid-cols-2 md:items-end md:gap-5" : ""}`}>
      {/* the photograph carries its identity into the product page (shared-element morph, Chromium 125+/Safari 18+; elsewhere a plain cut) */}
      <ViewTransition name={`product-${card.handle}`} share="morph" default="none">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-obsidian" style={contain && f.ground ? { background: f.ground } : undefined}>
        <Pan>
        <SmartImage
          src={card.image?.url}
          alt={card.image?.alt ?? card.title}
          fill
          priority={priority}
          quality={85}
          sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"
          className={contain ? "object-contain p-[6%]" : "object-cover"}
          style={{ objectPosition: f.objectPosition }}
        />
        {card.hoverImage && (
          <SmartImage
            src={card.hoverImage.url}
            alt=""
            fill
            quality={80}
            sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"
            className="object-cover opacity-0 transition-opacity duration-[var(--dur-panel-sm)] ease-[var(--ease-standard)] [@media(hover:hover)]:group-hover:opacity-100"
            style={{ objectPosition: frameStyle(card.hoverImage).objectPosition }}
          />
        )}
        </Pan>
        {!card.available && !card.catalogue && <span className="absolute left-3 top-3 bg-black/70 px-2.5 py-1 text-fine font-medium text-white backdrop-blur-sm">{card.stateLabel}</span>}
      </Link>
      </ViewTransition>
      <div className={`mt-3.5 flex items-start justify-between gap-3 ${featured ? "md:mt-0 md:pb-1" : ""}`}>
        <div className="min-w-0">
          <Heading className={`text-ui font-medium leading-snug tracking-[-0.011em] text-white [text-wrap:balance] md:text-[1rem] ${featured ? "md:font-medium md:!text-[1.5rem] md:!leading-tight lg:!text-[1.75rem]" : ""}`}>
            <Link href={href}><Nb text={card.title} /></Link>
          </Heading>
          {card.subtitle && <p className={`mt-1 text-meta text-silver ${featured ? "md:mt-2" : "truncate"}`}>{card.subtitle}</p>}
          {featured && card.summary && <p className="t-body mt-4 hidden max-w-sm md:block">{card.summary}</p>}
          <p className="tabular mt-1.5 text-meta text-white">
            <span className="font-medium">{card.priceLabel}</span>
            {card.options && <span className="font-normal text-ash"> · {card.options}</span>}
          </p>
        </div>
        <QuickAdd item={card.quick} href={href} soldOut={!card.available || card.catalogue} label={card.title} />
      </div>
    </article>
  );
}

/** `animate` staggers the cards in (used when a filter or sort changes what is shown, never on first load, so nothing waits on motion to be seen).
 *  `featureFirst` lets the lead piece span two columns from 768px: photograph beside a larger title, price and its catalogue summary. */
export function CardGrid({ cards, as = "h2", animate = false, featureFirst = false }: { cards: CardProduct[]; as?: "h2" | "h3"; animate?: boolean; featureFirst?: boolean }) {
  const feature = featureFirst && cards.length >= 4;
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 md:gap-y-14 xl:grid-cols-4">
      {cards.map((c, i) => (
        <li key={c.id} className={`${animate ? "animate-card" : ""} ${feature && i === 0 ? "md:col-span-2" : ""}`} style={animate ? ({ "--i": i } as React.CSSProperties) : undefined}>
          <ProductCard card={c} priority={i < 4} as={as} featured={feature && i === 0} />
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
  const fill = cards.length <= 3; // a short rail fills the desktop width instead of leaving a void
  return (
    <Rail header={header} fill={fill}>
      {cards.map((c) => (
        <div key={c.id} className={`w-[64vw] max-w-[400px] shrink-0 pr-3 sm:w-[40vw] md:pr-5 ${fill ? "lg:w-auto lg:max-w-none lg:pr-0" : "lg:w-[27vw]"}`}>
          <ProductCard card={c} />
        </div>
      ))}
    </Rail>
  );
}
