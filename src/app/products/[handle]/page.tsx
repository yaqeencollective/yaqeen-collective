import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, getProducts } from "@/lib/commerce";
import { PurchasePanel } from "@/components/purchase-panel";
import { ProductGallery } from "@/components/product-gallery";
import { Accordion } from "@/components/accordion";
import { ProductRail } from "@/components/product-card";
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

const row = "flex items-center justify-between gap-6 border-b border-line py-3 text-[14px] last:border-0";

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

  const items = [
    {
      id: "overview",
      title: "Overview",
      open: true,
      content: (
        <div className="space-y-5">
          <p className="t-body">{product.body}</p>
          {product.highlights.length > 0 && (
            <ul className="space-y-2.5">
              {product.highlights.map((h) => (
                <li key={h} className="flex gap-3 text-[15px] text-white">
                  <span className="mt-[10px] h-px w-3 shrink-0 bg-white/40" />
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
            title: "Details",
            content: (
              <dl>
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className={row}>
                    <dt className="text-silver">{k}</dt>
                    <dd className="text-right text-white">{v}</dd>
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
            title: "Size guide",
            content: (
              <div>
                <div className={`${row} text-[12px] text-ash`}>
                  <span>Your height</span>
                  <span>Size</span>
                </div>
                {sizeGuide.map((r) => (
                  <div key={r.size} className={row}>
                    <span className="text-silver">{r.height}</span>
                    <span className="font-medium text-white">{r.size}</span>
                  </div>
                ))}
              </div>
            ),
          },
        ]
      : []),
    {
      id: "delivery",
      title: "Delivery",
      content: (
        <div>
          <div className={row}><span className="text-silver">UK standard</span><span className="text-white">{site.shipping.ukStandard}</span></div>
          <div className={row}><span className="text-silver">Free UK delivery</span><span className="text-white">Over £{site.shipping.freeThresholdGBP}</span></div>
          <div className={row}><span className="text-silver">Dispatch</span><span className="text-white">{site.shipping.processing.split(" (")[0]}</span></div>
          <div className={row}><span className="text-silver">Returns</span><span className="text-white">14 days, unworn</span></div>
        </div>
      ),
    },
  ];

  return (
    <div className="pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <div className="pt-[calc(var(--bar-h)+var(--ann-h))] lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <ProductGallery images={product.images} title={product.title} />

        <div className="px-[var(--pad)] py-10 lg:sticky lg:top-[var(--bar-h)] lg:px-14 lg:py-20 xl:px-24">
          <nav aria-label="Breadcrumb" className="mb-6 hidden items-center gap-2 text-[13px] text-ash lg:flex">
            <Link href="/shop" className="transition-colors hover:text-white">Shop</Link>
            <span aria-hidden>/</span>
            <span className="text-silver">{product.type}</span>
          </nav>
          <h1 className="t-title text-white">{product.title}</h1>
          {product.subtitle && <p className="mt-2 text-[17px] text-silver">{product.subtitle}</p>}

          <div className="mt-6">
            <PurchasePanel product={product} />
          </div>

          <p className="t-body mt-10 max-w-lg">{product.summary}</p>

          <div className="mt-10">
            <Accordion items={items} />
          </div>

          {product.hadith && (
            <figure className="mt-12">
              <blockquote className="font-serif text-[1.5rem] italic leading-snug text-white">
                &ldquo;{product.hadith.text}&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-[13px] text-silver">{product.hadith.source}</figcaption>
            </figure>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="wrap pt-20 md:pt-28">
          <h2 className="t-title mb-8 md:mb-10">You may also like</h2>
          <ProductRail products={related} />
        </section>
      )}
    </div>
  );
}
