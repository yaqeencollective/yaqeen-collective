import Link from "next/link";
import { formatMoney, type Product } from "@/lib/commerce";
import { SmartImage } from "./ui/smart-image";
import { QuickAdd } from "./quick-add";

export function priceLabel(p: Product) {
  const { min, max } = p.priceRange;
  return min.amount === max.amount ? formatMoney(min) : `From ${formatMoney(min)}`;
}

export function quickItem(p: Product) {
  const sellable = p.variants.filter((v) => v.availableForSale);
  if (sellable.length !== 1 || p.variants.length !== 1) return null;
  const v = sellable[0];
  return {
    variantId: v.id,
    productHandle: p.handle,
    productTitle: p.title,
    variantTitle: v.title !== "Default" && v.title !== "Default Title" ? v.title : undefined,
    price: v.price,
    image: v.image ?? p.images[0],
  };
}

/** Edge-to-edge photograph, name and price underneath. No card, no frame. */
export function ProductCard({ product, priority = false, as: Heading = "h3" }: { product: Product; priority?: boolean; as?: "h2" | "h3" }) {
  const image = product.images[0];
  const href = `/products/${product.handle}`;
  return (
    <article className="group">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-obsidian">
        <SmartImage
          src={image?.url}
          alt={image?.alt ?? product.title}
          fill
          priority={priority}
          quality={85}
          sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"
          className="zoom object-cover"
        />
        {!product.availableForSale && (
          <span className="absolute left-3 top-3 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">Sold out</span>
        )}
      </Link>
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Heading className="text-[15px] font-medium leading-snug tracking-[-0.011em] text-white">
            <Link href={href}>{product.title}</Link>
          </Heading>
          {product.subtitle && <p className="mt-0.5 truncate text-[13px] text-silver">{product.subtitle}</p>}
          <p className="tabular mt-1 text-[14px] text-silver">{priceLabel(product)}</p>
        </div>
        <QuickAdd item={quickItem(product)} href={href} soldOut={!product.availableForSale} label={product.title} />
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 md:gap-y-14 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 4} as="h2" />
        </li>
      ))}
    </ul>
  );
}

/** Horizontal snap rail — swipe on touch, scroll on desktop. Bleeds to the screen edge. */
export function ProductRail({ products }: { products: Product[] }) {
  return (
    <ul className="no-scrollbar -mx-[var(--pad)] flex snap-x snap-mandatory scroll-pl-[var(--pad)] gap-3 overflow-x-auto px-[var(--pad)] md:gap-5">
      {products.map((p) => (
        <li key={p.id} className="w-[68vw] max-w-[420px] shrink-0 snap-start sm:w-[42vw] lg:w-[26vw]">
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
