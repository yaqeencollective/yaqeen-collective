import Image from "next/image";
import Link from "next/link";
import { formatMoney, type Product } from "@/lib/commerce";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const image = product.images[0];
  const { min, max } = product.priceRange;
  const priceStr = min.amount === max.amount ? formatMoney(min) : `From ${formatMoney(min)}`;

  return (
    <Link href={`/products/${product.handle}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-zinc-100">
        {image ? (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            priority={priority}
            sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 45vw, 90vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex items-end bg-gradient-to-br from-zinc-100 to-zinc-200 p-5">
            <span className="text-xs text-zinc-400">{product.title}</span>
          </div>
        )}
        {!product.availableForSale && (
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-4 px-1">
        <h3 className="text-sm font-semibold leading-snug text-zinc-900 transition-colors group-hover:text-gold">
          {product.title}
        </h3>
        {product.subtitle && (
          <p className="mt-0.5 text-xs text-zinc-400 line-clamp-1">{product.subtitle}</p>
        )}
        <p className="mt-1.5 text-sm font-medium text-zinc-900">{priceStr}</p>
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 4} />
        </li>
      ))}
    </ul>
  );
}
