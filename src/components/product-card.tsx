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

export function ProductCard({
  product,
  priority = false,
  lead = false,
  className = "",
}: {
  product: Product;
  priority?: boolean;
  /** Larger, landscape treatment used for the first item in a grid. */
  lead?: boolean;
  className?: string;
}) {
  const image = product.images[0];
  const href = `/products/${product.handle}`;
  return (
    <article className={`group ${className}`}>
      <Link
        href={href}
        className={`relative block overflow-hidden rounded-[28px] bg-charcoal ring-hair ${
          lead ? "aspect-[5/4] lg:aspect-[16/10]" : "aspect-[4/5]"
        }`}
      >
        <SmartImage
          src={image?.url}
          alt={image?.alt ?? product.title}
          fill
          priority={priority}
          sizes={lead ? "(min-width:1024px) 66vw, 100vw" : "(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw"}
          className="object-cover transition-transform duration-[900ms] ease-[var(--ease-out-expo)] group-hover:scale-[1.045]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-80" />
        {!product.availableForSale && (
          <span className="glass absolute left-3.5 top-3.5 rounded-full px-3 py-1 text-[11px] font-semibold text-snow">Sold out</span>
        )}
        {product.type && (
          <span className="absolute bottom-3.5 left-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
            {product.type}
          </span>
        )}
      </Link>
      <div className="mt-4 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-tight tracking-tight text-snow">
            <Link href={href}>{product.title}</Link>
          </h3>
          {product.subtitle && <p className="mt-1 truncate text-[13px] text-silver">{product.subtitle}</p>}
          <p className="tabular mt-1.5 text-[14px] font-medium text-snow/90">{priceLabel(product)}</p>
        </div>
        <QuickAdd item={quickItem(product)} href={href} soldOut={!product.availableForSale} label={product.title} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, lead = false }: { products: Product[]; lead?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:gap-y-14 xl:grid-cols-4">
      {products.map((p, i) => {
        const isLead = lead && i === 0 && products.length > 2;
        return (
          <li key={p.id} className={isLead ? "col-span-2 md:col-span-3 xl:col-span-2" : ""}>
            <ProductCard product={p} priority={i < 3} lead={isLead} />
          </li>
        );
      })}
    </ul>
  );
}

/** Horizontal snap rail of cards — swipe on mobile, scroll on desktop. */
export function ProductRail({ products }: { products: Product[] }) {
  return (
    <ul className="no-scrollbar -mx-5 flex scroll-pl-5 snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 lg:-mx-10 lg:scroll-pl-10 lg:px-10">
      {products.map((p) => (
        <li key={p.id} className="w-[72vw] max-w-[360px] shrink-0 snap-start sm:w-[44vw] lg:w-[24vw]">
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
