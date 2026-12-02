import Image from "next/image";
import Link from "next/link";
import { formatMoney, type Product } from "@/lib/commerce";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const image = product.images[0];
  const { min, max } = product.priceRange;
  const price = min.amount === max.amount ? formatMoney(min) : `From ${formatMoney(min)}`;

  return (
    <Link href={`/products/${product.handle}`} className="group block">
      {/* Image — 80% visual dominance via tall aspect ratio */}
      <div className="relative aspect-[3/4] overflow-hidden bg-cream">
        {image && (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        )}
        {!product.availableForSale && (
          <span className="absolute left-4 top-4 bg-charcoal/85 px-3 py-1 text-xs font-light uppercase tracking-widest text-ivory">
            Sold out
          </span>
        )}
      </div>
      {/* Text — Cormorant name, gold price */}
      <div className="mt-5 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg leading-snug">{product.title}</h3>
          {product.subtitle && (
            <p className="mt-1 text-sm font-light text-stone">{product.subtitle}</p>
          )}
        </div>
        <p className="shrink-0 text-sm font-medium text-gold">{price}</p>
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-16 lg:grid-cols-3">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 3} />
        </li>
      ))}
    </ul>
  );
}
