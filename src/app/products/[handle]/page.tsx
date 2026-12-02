import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, getProducts } from "@/lib/commerce";
import { PurchasePanel } from "@/components/purchase-panel";
import { ProductGallery } from "@/components/product-gallery";
import { ProductTabs } from "@/components/product-tabs";
import { ProductRail } from "@/components/product-card";
import { Reveal } from "@/components/ui/reveal";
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

const row = "flex items-center justify-between gap-6 border-b border-line py-3 text-sm last:border-0";

export default async function ProductPage({ params }: PageProps<"/products/[handle]">) {
  const { handle } = await params;
  const [product, all] = await Promise.all([getProduct(handle), getProducts()]);
  if (!product) notFound();

  const sizeGuide = product.sizeGuideRows ?? null;

  const related = [
    ...all.filter((p) => p.type === product.type && p.handle !== product.handle),
    ...all.filter((p) => p.type !== product.type),
  ].slice(0, 6);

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

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      content: (
        <div className="space-y-5">
          <p className="pretty text-[15px] leading-relaxed text-silver">{product.body}</p>
          {product.highlights.length > 0 && (
            <ul className="space-y-2.5">
              {product.highlights.map((h) => (
                <li key={h} className="flex gap-3 text-[15px] text-snow">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gold" />
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
    ...(Object.keys(product.specs).length
      ? [
          {
            id: "specs",
            label: "Details",
            content: (
              <dl>
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className={row}>
                    <dt className="text-silver">{k}</dt>
                    <dd className="text-right text-snow">{v}</dd>
                  </div>
                ))}
              </dl>
            ),
          },
        ]
      : []),
    ...(sizeGuide
      ? [
          {
            id: "size",
            label: "Size guide",
            content: (
              <div>
                <div className={`${row} text-[11px] font-semibold uppercase tracking-[0.18em] text-ash`}>
                  <span>Your height</span>
                  <span>Size</span>
                </div>
                {sizeGuide.map((r) => (
                  <div key={r.size} className={row}>
                    <span className="text-silver">{r.height}</span>
                    <span className="font-semibold text-snow">{r.size}</span>
                  </div>
                ))}
              </div>
            ),
          },
        ]
      : []),
    {
      id: "delivery",
      label: "Delivery",
      content: (
        <div>
          <div className={row}><span className="text-silver">UK standard</span><span className="text-snow">{site.shipping.ukStandard}</span></div>
          <div className={row}><span className="text-silver">Free UK delivery</span><span className="text-snow">Over £{site.shipping.freeThresholdGBP}</span></div>
          <div className={row}><span className="text-silver">Dispatch</span><span className="text-snow">{site.shipping.processing.split(" (")[0]}</span></div>
          <div className={row}><span className="text-silver">Returns</span><span className="text-snow">14 days, unworn</span></div>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-3 pb-8 pt-[76px] lg:px-10 lg:pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="mb-5 hidden items-center gap-2 text-[13px] text-ash lg:flex">
        <Link href="/shop" className="hover:text-snow">Shop</Link>
        <span>/</span>
        <span className="text-silver">{product.type}</span>
      </nav>

      <div className="lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-14 xl:gap-20">
        <ProductGallery images={product.images} title={product.title} />

        <div className="px-2 pt-8 lg:sticky lg:top-24 lg:px-0 lg:pt-0">
          <p className="kicker">{product.type}</p>
          <h1 className="display mt-4 text-[clamp(2.4rem,5vw,4rem)]">{product.title}</h1>
          {product.subtitle && <p className="mt-3 text-lg text-silver">{product.subtitle}</p>}
          <p className="pretty mt-6 max-w-lg text-[15px] leading-relaxed text-silver">{product.summary}</p>

          <div className="mt-8 border-t border-line pt-8">
            <PurchasePanel product={product} />
          </div>

          <div className="mt-10">
            <ProductTabs tabs={tabs} />
          </div>

          {product.hadith && (
            <figure className="mt-6 rounded-[1.75rem] bg-charcoal p-7 ring-hair">
              <p className="kicker">From the Sunnah</p>
              <blockquote className="mt-4 font-serif text-[1.45rem] italic leading-snug text-snow">
                &ldquo;{product.hadith.text}&rdquo;
              </blockquote>
              <figcaption className="mt-4 text-xs text-silver">{product.hadith.source}</figcaption>
            </figure>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="pt-28 lg:pt-36">
          <Reveal className="mb-8 px-2 lg:px-0">
            <p className="kicker">Complete the look</p>
            <h2 className="headline mt-3 text-[clamp(1.8rem,3.6vw,2.75rem)]">You may also like</h2>
          </Reveal>
          <div className="px-2 lg:px-0">
            <ProductRail products={related} />
          </div>
        </section>
      )}
    </div>
  );
}
