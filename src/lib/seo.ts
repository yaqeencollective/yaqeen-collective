import type { Collection, Product } from "./commerce/types";
import type { Review } from "./reviews";
import { isUpcomingProduct, variantAvailability } from "./availability";

/**
 * Search metadata and structured data, all derived from genuine catalogue data. Pure functions (unit-tested in tests/seo.test.ts).
 * Rules: nothing is invented (no ratings without imported reviews, no address, no opening hours, no stock claims beyond the
 * provider's `availableForSale`), offers are published only while checkout is really live, and unvalidated lines never appear.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yaqeencollective.com").replace(/\/$/, "");
export const BRAND = "Yaqeen Collective";

/** Previews and staging must never be indexed; only the production deployment is. Local builds (no VERCEL_ENV) are indexable by design. */
export const isIndexable = (env: string | undefined = process.env.VERCEL_ENV) => !env || env === "production";

export const absolute = (url: string, base: string = SITE_URL) => (/^https?:\/\//.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`);

const gbpText = (amount: string, currency = "GBP") => (currency === "GBP" ? `£${Number(amount).toFixed(2)}` : `${Number(amount).toFixed(2)} ${currency}`);

/** "Al-Mukallah Edition Shemagh, Royal Black": the product type is added only when the name does not already say it. */
export function productTitle(p: Pick<Product, "title" | "subtitle" | "type">): string {
  const base = p.title.toLowerCase().includes(p.type.toLowerCase()) ? p.title : `${p.title} ${p.type}`;
  return p.subtitle ? `${base}, ${p.subtitle}` : base;
}

/** Summary (the brand's own words) plus the factual price line; no commercial promises. */
export function productDescription(p: Pick<Product, "summary" | "priceRange">): string {
  const from = p.priceRange.min.amount === p.priceRange.max.amount ? gbpText(p.priceRange.min.amount, p.priceRange.min.currencyCode) : `from ${gbpText(p.priceRange.min.amount, p.priceRange.min.currencyCode)}`;
  const summary = p.summary.trim().replace(/\.?$/, ".");
  return `${summary} ${from.charAt(0).toUpperCase()}${from.slice(1)}. By ${BRAND}, a British Muslim lifestyle brand.`;
}

const plural = (type: string, n: number) => (n === 1 ? type.toLowerCase() : `${type.toLowerCase()}s`);

/** The owner's collection description when there is one; otherwise a factual line built from the real products. */
export function collectionDescription(c: Pick<Collection, "title" | "description">, products: Pick<Product, "title" | "type" | "priceRange">[]): string {
  if (c.description?.trim()) return c.description.trim();
  if (!products.length) return `${c.title} from ${BRAND}.`;
  const types = [...new Set(products.map((p) => p.type))];
  const noun = types.length === 1 ? plural(types[0], products.length) : "pieces";
  const names = products.slice(0, 3).map((p) => p.title);
  const min = Math.min(...products.map((p) => Number(p.priceRange.min.amount))).toFixed(2);
  const more = products.length > names.length ? " and more" : "";
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")}${more ? "," : " and"} ${names[names.length - 1]}${more}` : names[0];
  return `${products.length} ${noun} from ${BRAND}: ${list}. From £${min}.`;
}

export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: absolute(t.path) })),
  };
}

export function organizationJsonLd(o: { email: string; description: string; sameAs: string[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: BRAND,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/mark.png`,
    email: o.email,
    description: o.description,
    ...(o.sameAs.length && { sameAs: o.sameAs }),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: BRAND,
    url: SITE_URL,
    inLanguage: "en-GB",
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
  };
}

/**
 * Product + Offer data.
 * - `offers` appear only when `checkoutLive`: until payments are connected the site cannot sell, so it must not advertise purchasable offers.
 * - availability is the provider's `availableForSale`; nothing about quantity is published.
 * - aggregateRating/review exist only when genuine imported reviews exist for this product.
 */
export function productJsonLd(p: Product, opts: { checkoutLive: boolean; reviews?: Review[] }) {
  const url = `${SITE_URL}/products/${p.handle}`;
  const multi = p.variants.length > 1;
  const reviews = (opts.reviews ?? []).filter((r) => r.rating >= 1 && r.rating <= 5);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: productTitle(p),
    description: p.summary,
    url,
    image: p.images.map((i) => absolute(i.url)),
    brand: { "@type": "Brand", name: BRAND },
    category: p.type,
    ...(p.specs.Material && { material: p.specs.Material }),
    ...(p.specs.Colour && { color: p.specs.Colour }),
    ...(opts.checkoutLive && !isUpcomingProduct(p) && {
      offers: p.variants.map((v) => ({
        "@type": "Offer",
        ...(multi && { name: v.title }),
        url,
        price: Number(v.price.amount).toFixed(2),
        priceCurrency: v.price.currencyCode,
        itemCondition: "https://schema.org/NewCondition",
        availability: ({ in_stock: "https://schema.org/InStock", low_stock: "https://schema.org/LimitedAvailability", sold_out: "https://schema.org/OutOfStock", preorder: "https://schema.org/PreOrder", coming_soon: "https://schema.org/OutOfStock", launching_soon: "https://schema.org/OutOfStock" } as const)[variantAvailability(p, v).state],
        seller: { "@id": `${SITE_URL}/#organization` },
      })),
    }),
    ...(reviews.length && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: (reviews.reduce((n, r) => n + r.rating, 0) / reviews.length).toFixed(1), reviewCount: reviews.length },
      review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", reviewRating: { "@type": "Rating", ratingValue: r.rating }, author: { "@type": "Person", name: r.name }, datePublished: r.date, reviewBody: r.body })),
    }),
  };
}

export function collectionJsonLd(c: Pick<Collection, "handle" | "title">, description: string, products: Pick<Product, "handle">[]) {
  const url = `${SITE_URL}/collections/${c.handle}`;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    name: c.title,
    description,
    url,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: { "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/products/${p.handle}` })) },
  };
}

/** Safe for an inline <script type="application/ld+json">. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
