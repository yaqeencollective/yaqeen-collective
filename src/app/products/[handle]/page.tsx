import { getShippingConfig } from "@/lib/shipping-settings";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProduct, getProducts } from "@/lib/commerce";
import { publicProduct } from "@/lib/commerce/public";
import { UpcomingPanel } from "@/components/upcoming-panel";
import { isUpcomingProduct } from "@/lib/availability";
import { getConfig } from "@/lib/content";
import { PurchasePanel, type Colour } from "@/components/purchase-panel";
import { ProductGallery } from "@/components/product-gallery";
import { Accordion } from "@/components/accordion";
import { ProductRail } from "@/components/product-card";
import { LookSection } from "@/components/look-section";
import { Words } from "@/components/ui/words";
import { toCard } from "@/lib/card";
import { galleryOrder } from "@/lib/media-roles";
import { completeTheLook } from "@/lib/look";
import { getCollection } from "@/lib/commerce";
import { gbp } from "@/lib/shipping";
import { forProduct } from "@/lib/reviews";
import { IconStar } from "@/components/ui/icons";
import { breadcrumbJsonLd, jsonLd, productDescription, productJsonLd, productTitle } from "@/lib/seo";
import { loadReviews } from "@/lib/reviews-source";
import { statsOf } from "@/lib/review-stats";
import { Stars } from "@/components/reviews/stars";
import site from "../../../../data/site.json";
import { futureFeaturesPublic } from "@/lib/launch-flags";
import { checkoutIsLive } from "@/lib/launch-flags";

export async function generateStaticParams() {
  const all = (await getProducts()).map((p) => ({ handle: p.handle }));
  return all.length ? all : [{ handle: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/products/[handle]">): Promise<Metadata> {
  const product = await getProduct((await params).handle);
  if (!product) return {};
  const title = productTitle(product);
  const description = productDescription(product);
  const lead = product.images[0];
  return {
    title,
    description,
    alternates: { canonical: `/products/${product.handle}` },
    // A product that is not on sale is not advertised to search engines until it launches.
    ...(isUpcomingProduct(product) && { robots: { index: false, follow: true } }),
    openGraph: { title, description, url: `/products/${product.handle}`, type: "website", images: lead ? [{ url: lead.url, width: lead.width, height: lead.height, alt: lead.alt }] : undefined },
  };
}

/** Colour families: designs sold as separate products (kufis by subtitle, thobes by leading colour word). */
const HEX: Record<string, string> = { white: "#f4f1ea", black: "#0b0b0b", grey: "#8b8d8f", gray: "#8b8d8f", "royal black": "#0b0b0b", "pristine white": "#f4f1ea", "royal navy": "#1b2a4a", "cream gold": "#d9c79a", "deep emerald": "#0f5b4a" };
const LEAD = /^(white|black|grey|gray)\s+/i;
const familyOf = (p: { title: string; type: string }) => `${p.type}|${p.title.replace(LEAD, "").toLowerCase()}`;
const labelOf = (p: { title: string; subtitle?: string }) => (LEAD.test(p.title) ? p.title.match(LEAD)![1] : p.subtitle ?? "");

const row = "flex items-center justify-between gap-6 border-b border-line py-3 text-meta last:border-0";

export default async function ProductPage({ params }: PageProps<"/products/[handle]">) {
  const { handle } = await params;
  const [product, all] = await Promise.all([getProduct(handle), getProducts()]);
  if (!product) notFound();
  // A pre-order product is sold only through the Winter Collection page (one place for the pre-order price, registration and the rules), so its price can never differ between pages.
  if (product.preorderEnabled && product.handle === "heavyweight-moroccan-djellaba") redirect("/winter-drop");

  const fam = all.filter((p) => familyOf(p) === familyOf(product) && (p.type === "Kufi" || p.type === "Thobe"));
  const colours: Colour[] = fam
    .map((p) => ({ handle: p.handle, label: labelOf(p), hex: HEX[labelOf(p).toLowerCase()] ?? "", active: p.handle === product.handle }))
    .filter((c) => c.hex);

  const upcoming = isUpcomingProduct(product);
  // A product that has not launched is not shown at all until the founder approves it (data/site.json launch switch).
  if (upcoming && product.lifecycle !== "live" && !futureFeaturesPublic()) notFound();
  const [{ newsletter }, ship] = await Promise.all([getConfig(), getShippingConfig()]);
  const single = galleryOrder(product.images).length <= 1;
  const sizeGuide = product.sizeGuideRows ?? null;
  const facts = [
    { text: `Free UK delivery on orders of ${gbp(ship.freeThresholdGBP)} or more`, href: "/pages/shipping" },
    { text: `Dispatched in ${site.shipping.processing.split(" (")[0].replace("business", "working")}`, href: "/pages/shipping" },
    { text: "14-day returns on unworn items", href: "/pages/returns" },
  ];
  const allReviews = await loadReviews();
  const allProductReviews = forProduct(allReviews, product.handle);
  const productStats = statsOf(allProductReviews);
  const productReviews = allProductReviews.slice(0, 3);
  const bestsellers = (await getCollection("bestsellers"))?.products.map((p) => p.handle) ?? [];
  const look = upcoming ? [] : completeTheLook(toCard(product), all.map(toCard), { bestsellers });

  const buyable = all.filter((p) => !isUpcomingProduct(p));
  const related = [
    ...buyable.filter((p) => p.type === product.type && p.handle !== product.handle),
    ...buyable.filter((p) => p.type !== product.type && p.handle !== product.handle),
  ].slice(0, 6);

  const structured = [
    productJsonLd(product, { checkoutLive: checkoutIsLive(), reviews: forProduct(allReviews, product.handle) }),
    breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Shop", path: "/shop" }, { name: productTitle(product), path: `/products/${product.handle}` }]),
  ];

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
                <li key={h} className="flex gap-3 text-ui text-white">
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
            open: true,
            content: (
              <div>
                <div className={`${row} text-fine text-ash`}>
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
    ...(upcoming ? [] : [{
      id: "delivery",
      title: "Delivery",
      content: (
        <div>
          <div className={row}><span className="text-silver">UK standard</span><span className="text-white">{ship.deliveryDays ? `${ship.deliveryDays.min}\u2013${ship.deliveryDays.max} business days` : gbp(ship.ukStandardPriceGBP)}</span></div>
          <div className={row}><span className="text-silver">Free UK delivery</span><span className="text-white">Over {gbp(ship.freeThresholdGBP)}</span></div>
          <div className={row}><span className="text-silver">Dispatch</span><span className="text-white">{site.shipping.processing.split(" (")[0]}</span></div>
          <div className={row}><span className="text-silver">Returns</span><span className="text-white">14 days, unworn</span></div>
        </div>
      ),
    }]),
  ];

  return (
    <div className="pb-8">
      {structured.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(d) }} />)}

      <div className="pt-[calc(var(--bar-h)+var(--ann-h))] md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className={single ? "md:sticky md:top-[var(--bar-h)]" : undefined}>
          <ProductGallery images={product.images} title={product.title} handle={product.handle} />
        </div>

        <div className={`px-[var(--pad)] pb-10 pt-7 md:px-8 md:py-14 lg:px-14 lg:py-20 xl:px-24 ${single ? "" : "md:sticky md:top-[var(--bar-h)]"}`}>
          <nav aria-label="Breadcrumb" className="mb-6 hidden items-center gap-2 text-meta text-ash md:flex">
            <Link href={upcoming && product.type === "Djellaba" ? "/winter" : "/shop"} className="transition-colors hover:text-white">{upcoming && product.type === "Djellaba" ? "Winter" : "Shop"}</Link>
            <span aria-hidden>/</span>
            <span className="text-silver">{product.type}</span>
          </nav>
          <h1 className="t-title text-white [text-wrap:balance]"><Words text={product.title} start={110} step={55} duration="620ms" /></h1>
          {product.subtitle && <p className="pdp-in mt-1.5 text-ui text-silver" style={{ "--i": 1 } as React.CSSProperties}>{product.subtitle}</p>}
          {productStats.count > 0 && productStats.average !== null && (
            <p className="t-small mt-3 flex items-center gap-1.5">
              <Stars n={productStats.average} size={14} label={`Rated ${productStats.average.toFixed(1)} out of 5 from ${productStats.count} ${productStats.count === 1 ? "review" : "reviews"}`} />
              <span className="tabular text-white">{productStats.average.toFixed(1)}</span>
              <a href="#reviews" className="underline-offset-4 hover:underline">· {productStats.count} {productStats.count === 1 ? "review" : "reviews"}</a>
            </p>
          )}

          <div className="pdp-in mt-5" style={{ "--i": 2 } as React.CSSProperties}>
            {upcoming ? (
              <UpcomingPanel product={product} consentText={newsletter.consentText} source={product.type === "Djellaba" ? "winter" : "product"} />
            ) : (
              <PurchasePanel product={publicProduct(product)} colours={colours} sizeGuide={sizeGuide} facts={facts} notifyConsentText={newsletter.consentText} />
            )}
            {upcoming && product.preview && product.images.length > 0 && <p className="mt-5 text-meta text-ash">Concept preview. Not the confirmed product.</p>}
          </div>

          <p className="t-body pdp-in mt-10 max-w-lg" style={{ "--i": 4 } as React.CSSProperties}>{product.summary}</p>

          <div className="mt-10">
            <Accordion items={items} />
          </div>

          {productReviews.length > 0 && (
            <section id="reviews" aria-labelledby="rev-h" className="mt-12 border-t border-line pt-8">
              <h2 id="rev-h" className="t-sub">Customer reviews</h2>
              <ul className="mt-6 space-y-8">
                {productReviews.map((r) => (
                  <li key={r.id}>
                    <span className="flex gap-0.5 text-gold" role="img" aria-label={`${r.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, i) => <IconStar key={i} size={14} className={i < r.rating ? "" : "opacity-25"} />)}
                    </span>
                    {r.title && <p className="mt-2 text-ui font-medium text-white">{r.title}</p>}
                    <p className="t-body mt-1.5 !text-white/80">{r.body}</p>
                    <p className="t-small mt-2">{r.name}{r.verified ? " · Verified purchase" : ""}</p>
                  </li>
                ))}
              </ul>
              <a href={`/reviews?product=${product.handle}`} className="mt-6 inline-flex min-h-11 items-center text-meta text-silver underline-offset-4 hover:text-white hover:underline">{productStats.count > productReviews.length ? `Read all ${productStats.count} reviews` : "All customer reviews"}</a>
            </section>
          )}

          {product.hadith && (
            <figure className="mt-12">
              <blockquote className="font-serif text-[1.5rem] italic leading-snug text-white">
                &ldquo;{product.hadith.text}&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-meta text-silver">{product.hadith.source}</figcaption>
            </figure>
          )}
        </div>
      </div>

      <LookSection pieces={look} />

      {related.length > 0 && (
        <section className="wrap pt-20 md:pt-28">
          <h2 className="t-title mb-8 md:mb-10">You may also like</h2>
          <ProductRail products={related.filter((p) => !look.some((l) => l.handle === p.handle))} />
        </section>
      )}
    </div>
  );
}
