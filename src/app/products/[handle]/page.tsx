import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProduct, getProducts } from "@/lib/commerce";
import { AddToCart } from "@/components/add-to-cart";
import catalogue from "../../../../data/catalogue.json";
import site from "../../../../data/site.json";

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ handle: p.handle }));
}

export async function generateMetadata({ params }: PageProps<"/products/[handle]">): Promise<Metadata> {
  const product = await getProduct((await params).handle);
  if (!product) return {};
  const title = product.subtitle ? `${product.title} – ${product.subtitle}` : product.title;
  return {
    title,
    description: product.summary,
    alternates: { canonical: `/products/${product.handle}` },
    openGraph: { title, description: product.summary, images: product.images.slice(0, 1).map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[handle]">) {
  const product = await getProduct((await params).handle);
  if (!product) notFound();

  const sizeGuide = product.sizeGuide
    ? (catalogue.sizeGuides as Record<string, { height: string; size: string }[]>)[product.sizeGuide]
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.summary,
    image: product.images.map((i) => i.url),
    brand: { "@type": "Brand", name: "Yaqeen Collective" },
    offers: product.variants.map((v) => ({
      "@type": "Offer",
      price: v.price.amount,
      priceCurrency: v.price.currencyCode,
      availability: v.availableForSale ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })),
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-6 pt-12 md:grid-cols-2 md:gap-16 lg:px-10 lg:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      {/* Images — left column */}
      <div className="space-y-3">
        {product.images.map((img, i) => (
          <div key={img.url} className="relative aspect-[4/5] overflow-hidden bg-cream">
            <Image
              src={img.url}
              alt={img.alt}
              fill
              priority={i === 0}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {/* Details — right column, sticky */}
      <div className="md:sticky md:top-8 md:self-start">
        <p className="text-xs font-light uppercase tracking-[0.2em] text-stone">{product.type}</p>

        {/* Product name — large Cormorant */}
        <h1 className="mt-3 font-serif text-5xl font-semibold leading-tight sm:text-6xl">
          {product.title}
        </h1>
        {product.subtitle && (
          <p className="mt-3 text-lg font-light text-stone">{product.subtitle}</p>
        )}

        <p className="mt-7 font-light leading-relaxed text-charcoal/80">{product.summary}</p>

        {/* Add to cart — includes price (shown gold) + size pills + black button */}
        <AddToCart product={product} />

        {/* Shipping note */}
        <p className="mt-3 text-xs font-light text-stone">
          {site.shipping.ukStandard} UK delivery · 14-day returns
        </p>

        {/* Accordions */}
        <div className="mt-12 space-y-0">
          <details className="group border-t border-sand/50 py-5" open>
            <summary className="cursor-pointer list-none text-sm font-medium uppercase tracking-widest">
              Details
            </summary>
            <p className="mt-4 text-sm font-light leading-relaxed text-stone">{product.body}</p>
            {product.highlights.length > 0 && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm font-light text-stone">
                {product.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
          </details>

          {Object.keys(product.specs).length > 0 && (
            <details className="border-t border-sand/50 py-5">
              <summary className="cursor-pointer list-none text-sm font-medium uppercase tracking-widest">
                Specifications
              </summary>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-light text-stone">{k}</dt>
                    <dd className="font-light">{v}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}

          {sizeGuide && (
            <details className="border-t border-sand/50 py-5">
              <summary className="cursor-pointer list-none text-sm font-medium uppercase tracking-widest">
                Size guide
              </summary>
              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="text-stone">
                    <th className="pb-2 font-light">Your height</th>
                    <th className="pb-2 font-light">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {sizeGuide.map((r) => (
                    <tr key={r.size} className="border-t border-sand/30">
                      <td className="py-2 font-light">{r.height}</td>
                      <td className="font-light">{r.size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}

          <details className="border-t border-sand/50 py-5">
            <summary className="cursor-pointer list-none text-sm font-medium uppercase tracking-widest">
              Delivery &amp; returns
            </summary>
            <p className="mt-4 text-sm font-light text-stone">
              UK Standard {site.shipping.ukStandard}. Free UK delivery over £
              {site.shipping.freeThresholdGBP}. Returns accepted within 14 days on unused, unworn
              items in original packaging.
            </p>
          </details>
        </div>

        {product.hadith && (
          <figure className="mt-12 border-l-2 border-gold pl-6">
            <blockquote className="font-serif text-xl font-light leading-relaxed italic">
              "{product.hadith.text}"
            </blockquote>
            <figcaption className="mt-3 text-sm font-light text-stone">{product.hadith.source}</figcaption>
          </figure>
        )}

        <p className="mt-12 font-serif text-xl font-light">{site.brand.tagline}</p>
      </div>
    </div>
  );
}
