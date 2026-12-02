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
      availability: v.availableForSale
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    })),
  };

  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 pb-24 md:pt-14 lg:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <div className="md:grid md:grid-cols-2 md:gap-16 lg:gap-24">
        {/* Images */}
        <div className="space-y-3">
          {product.images.map((img, i) => (
            <div key={img.url} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-zinc-100">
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
          {product.images.length === 0 && (
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-zinc-100 flex items-end p-6">
              <span className="text-sm text-zinc-400">{product.title}</span>
            </div>
          )}
        </div>

        {/* Product info — sticky on desktop */}
        <div className="mt-10 md:mt-0 md:sticky md:top-24 md:self-start">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">{product.type}</p>

          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {product.title}
          </h1>
          {product.subtitle && (
            <p className="mt-3 text-base font-light text-zinc-500">{product.subtitle}</p>
          )}

          <p className="mt-7 font-light leading-relaxed text-zinc-600">{product.summary}</p>

          <AddToCart product={product} />

          {/* Delivery note */}
          <p className="mt-3 text-xs text-zinc-400">
            {site.shipping.ukStandard} UK delivery · 14-day returns
          </p>

          {/* Accordions */}
          <div className="mt-10 space-y-0 border-t border-zinc-100">
            <details className="group py-5 border-b border-zinc-100" open>
              <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold uppercase tracking-widest">
                Details
                <span className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
              </summary>
              <div className="mt-4 space-y-3">
                <p className="text-sm font-light leading-relaxed text-zinc-500">{product.body}</p>
                {product.highlights.length > 0 && (
                  <ul className="list-disc space-y-1.5 pl-5 text-sm font-light text-zinc-500">
                    {product.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            </details>

            {Object.keys(product.specs).length > 0 && (
              <details className="group py-5 border-b border-zinc-100">
                <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold uppercase tracking-widest">
                  Specifications
                  <span className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
                </summary>
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
                  {Object.entries(product.specs).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="font-light text-zinc-400">{k}</dt>
                      <dd className="font-light text-zinc-700">{v}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}

            {sizeGuide && (
              <details className="group py-5 border-b border-zinc-100">
                <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold uppercase tracking-widest">
                  Size guide
                  <span className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
                </summary>
                <table className="mt-4 w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="pb-2 font-semibold text-zinc-400 text-xs uppercase tracking-wider">Height</th>
                      <th className="pb-2 font-semibold text-zinc-400 text-xs uppercase tracking-wider">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {sizeGuide.map((r) => (
                      <tr key={r.size}>
                        <td className="py-2.5 font-light text-zinc-600">{r.height}</td>
                        <td className="font-light text-zinc-900">{r.size}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}

            <details className="group py-5 border-b border-zinc-100">
              <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold uppercase tracking-widest">
                Delivery &amp; returns
                <span className="text-zinc-400 transition-transform group-open:rotate-180">▾</span>
              </summary>
              <p className="mt-4 text-sm font-light leading-relaxed text-zinc-500">
                UK Standard {site.shipping.ukStandard}. Free UK delivery on orders over £
                {site.shipping.freeThresholdGBP}. Returns accepted within 14 days on unused, unworn
                items in original packaging.
              </p>
            </details>
          </div>

          {product.hadith && (
            <figure className="mt-10 rounded-2xl bg-zinc-50 p-6">
              <blockquote className="font-serif text-lg font-light italic leading-relaxed text-zinc-700">
                &ldquo;{product.hadith.text}&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-xs font-medium text-zinc-400">{product.hadith.source}</figcaption>
            </figure>
          )}

          <p className="mt-10 font-serif text-xl font-light italic text-gold/80">{site.brand.tagline}</p>
        </div>
      </div>
    </div>
  );
}
